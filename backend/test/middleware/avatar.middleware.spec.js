import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  recibirArchivo: vi.fn(),
  sharp: vi.fn(),
  metadata: vi.fn(),
  rotate: vi.fn(),
  resize: vi.fn(),
  webp: vi.fn(),
  toBuffer: vi.fn(),
}));

vi.mock('multer', () => {
  class MulterError extends Error {
    constructor(code) {
      super(code);
      this.code = code;
    }
  }

  const multer = Object.assign(
    () => ({
      single: () => simulados.recibirArchivo,
    }),
    {
      memoryStorage: vi.fn(),
      MulterError,
    }
  );

  return { default: multer };
});

vi.mock('sharp', () => ({
  default: simulados.sharp,
}));

import multer from 'multer';
import {
  recibirAvatar,
  guardarAvatar,
} from '../../src/middleware/avatar.middleware.js';
import {
  recibirImagenReceta,
  guardarImagenReceta,
} from '../../src/middleware/imagen-receta.middleware.js';

describe('Avatar del usuario', () => {
  let req;
  let res;
  let next;

  const prepararPrueba = () => {
    vi.resetAllMocks();

    req = {
      file: {
        buffer: Buffer.from('imagen-de-prueba'),
      },
    };

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();

    simulados.recibirArchivo.mockImplementation(
      (_req, _res, callback) => callback()
    );

    const procesador = {
      metadata: simulados.metadata,
      rotate: simulados.rotate,
      resize: simulados.resize,
      webp: simulados.webp,
      toBuffer: simulados.toBuffer,
    };

    simulados.sharp.mockReturnValue(procesador);
    simulados.rotate.mockReturnValue(procesador);
    simulados.resize.mockReturnValue(procesador);
    simulados.webp.mockReturnValue(procesador);

    simulados.metadata.mockResolvedValue({
      format: 'png',
      pages: 1,
    });

    simulados.toBuffer.mockResolvedValue(
      Buffer.from('imagen-webp')
    );
  };
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    prepararPrueba();
  }

  it('continúa cuando se recibe un archivo, rechaza una petición sin archivo, devuelve 413 cuando Multer detecta un archivo demasiado grande, rechaza un campo de archivo no permitido y envía un error inesperado de recepción al gestor de errores', () => {
    recibirAvatar(req, res, next);

    expect(next).toHaveBeenCalledExactlyOnceWith();
    expect(res.status).not.toHaveBeenCalled();

    reiniciar();

    delete req.file;

    recibirAvatar(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Debes seleccionar una imagen.',
    });
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    simulados.recibirArchivo.mockImplementation(
      (_req, _res, callback) => {
        callback(new multer.MulterError('LIMIT_FILE_SIZE'));
      }
    );

    recibirAvatar(req, res, next);

    expect(res.status).toHaveBeenCalledWith(413);
    expect(res.json).toHaveBeenCalledWith({
      error: 'La imagen no puede superar los 2 MB.',
    });
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    simulados.recibirArchivo.mockImplementation(
      (_req, _res, callback) => {
        callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE'));
      }
    );

    recibirAvatar(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Envía únicamente una imagen en el campo avatar.',
    });
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    {
      const error = new Error('Fallo de recepción');

      simulados.recibirArchivo.mockImplementation(
        (_req, _res, callback) => callback(error)
      );

      recibirAvatar(req, res, next);

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
    }
  });

  it('procesa una imagen y prepara el avatar WebP', async () => {
    for (const format of ['jpeg', 'png', 'webp']) {
      reiniciar();

      simulados.metadata.mockResolvedValue({
        format,
        pages: 1,
      });

      await guardarAvatar(req, res, next);

      expect(simulados.sharp).toHaveBeenCalledWith(
        req.file.buffer,
        {
          limitInputPixels: 16_000_000,
          failOn: 'warning',
        }
      );

      expect(simulados.rotate).toHaveBeenCalledTimes(1);
      expect(simulados.resize).toHaveBeenCalledExactlyOnceWith(
        512,
        512,
        {
          fit: 'cover',
          position: 'centre',
        }
      );
      expect(simulados.webp).toHaveBeenCalledExactlyOnceWith({
        quality: 85,
      });

      expect(req.avatarGuardado).toEqual({
        datos: Buffer.from('imagen-webp'),
      });
      expect(next).toHaveBeenCalledExactlyOnceWith();
      expect(res.status).not.toHaveBeenCalled();
    }
  });

  it('rechaza un formato de imagen no permitido, rechaza una imagen animada, rechaza una imagen que no puede leerse y rechaza la imagen si falla su conversión', async () => {
    simulados.metadata.mockResolvedValue({
      format: 'gif',
      pages: 1,
    });

    await guardarAvatar(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.toBuffer).not.toHaveBeenCalled();
    expect(req.avatarGuardado).toBeUndefined();
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    simulados.metadata.mockResolvedValue({
      format: 'webp',
      pages: 2,
    });

    await guardarAvatar(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.toBuffer).not.toHaveBeenCalled();
    expect(req.avatarGuardado).toBeUndefined();
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    simulados.metadata.mockRejectedValue(
      new Error('Imagen inválida')
    );

    await guardarAvatar(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error:
        'La imagen no es válida o supera las dimensiones permitidas.',
    });
    expect(req.avatarGuardado).toBeUndefined();
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    simulados.toBuffer.mockRejectedValue(
      new Error('Fallo de conversión')
    );

    await guardarAvatar(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(req.avatarGuardado).toBeUndefined();
    expect(next).not.toHaveBeenCalled();
  });
  describe('Imagen de receta', () => {
    const fallarRecepcion = codigo => simulados.recibirArchivo.mockImplementation(
      (_req, _res, callback) => callback(new multer.MulterError(codigo))
    );

    it('responde a', async () => {
      for (const { middleware, preparar, status } of [
        { caso: 'una imagen de más de 5 MB', middleware: recibirImagenReceta, preparar: () => fallarRecepcion('LIMIT_FILE_SIZE'), status: 413 },
        { caso: 'varios archivos', middleware: recibirImagenReceta, preparar: () => fallarRecepcion('LIMIT_FILE_COUNT'), status: 400 },
        { caso: 'una petición sin imagen', middleware: recibirImagenReceta, preparar: () => delete req.file, status: 400 },
        { caso: 'una imagen animada', middleware: guardarImagenReceta, preparar: () => simulados.metadata.mockResolvedValue({ format: 'webp', pages: 2 }), status: 400 },
        { caso: 'una imagen corrupta', middleware: guardarImagenReceta, preparar: () => simulados.metadata.mockRejectedValue(new Error('corrupta')), status: 400 },
        { caso: 'una imagen válida', middleware: guardarImagenReceta, preparar: () => undefined, status: null },
      ]) {
        reiniciar();

        preparar();

        await middleware(req, res, next);

        if (status) {
          expect(res.status).toHaveBeenCalledWith(status);
          expect(next).not.toHaveBeenCalled();
        } else {
          expect(simulados.resize).toHaveBeenCalledWith({ width: 1600, height: 1200, fit: 'inside', withoutEnlargement: true });
          expect(req.imagenRecetaGuardada).toEqual({ datos: Buffer.from('imagen-webp') });
          expect(next).toHaveBeenCalledExactlyOnceWith();
        }
      }
    });
  });
});