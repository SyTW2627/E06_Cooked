import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { Subscription } from 'rxjs';

import { Temporizador } from '../../models/temporizador';
import { TemporizadoresService } from '../../services/temporizadores.service';

type Accion = 'consultar' | 'iniciar' | 'pausar' | 'ampliar';

@Component({
  selector: 'app-temporizador-paso',
  standalone: true,
  templateUrl: './temporizador-paso.html',
  styleUrl: './temporizador-paso.scss',
})
export class TemporizadorPaso {
  private servicio = inject(TemporizadoresService);
  private destruccion = inject(DestroyRef);

  preparacionId = input.required<number>();
  pasoId = input.required<number>();
  habilitado = input(false);
  revision = input(0);

  // El padre bloquea completar el paso hasta confirmar el vencimiento.
  bloqueado = output<boolean>();

  temporizador = signal<Temporizador | null>(null);
  restantes = signal(0);
  ocupado = signal(false);
  error = signal('');
  minutosExtra = signal('1');

  private peticion: Subscription | null = null;
  private contexto = 0;
  private horaServidor = 0;
  private referenciaLocal = 0;
  private ultimaConsulta = 0;
  private avisoEmitido = false;
  private audio: AudioContext | null = null;

  constructor() {
    effect(onCleanup => {
      this.preparacionId();
      this.pasoId();
      this.revision();

      const contexto = ++this.contexto;

      untracked(() => {
        this.temporizador.set(null);
        this.restantes.set(0);
        this.error.set('');
        this.ocupado.set(false);
        this.minutosExtra.set('1');
        this.avisoEmitido = false;
        this.bloqueado.emit(true);

        this.solicitar('consultar');
      });

      const intervalo = window.setInterval(() => {
        if (contexto === this.contexto) {
          this.actualizarCuenta();
        }
      }, 250);

      onCleanup(() => {
        clearInterval(intervalo);
        this.peticion?.unsubscribe();
        this.peticion = null;
      });
    });

    this.destruccion.onDestroy(() => {
      this.contexto++;
      this.peticion?.unsubscribe();

      if (this.audio) {
        void this.audio.close().catch(() => {});
      }
    });
  }


  porcentajeRestante(): number {
    const duracion = this.temporizador()?.duracion_segundos ?? 0;

    if (duracion <= 0) return 0;

    const porcentaje = (this.restantes() / duracion) * 100;
    return Math.min(100, Math.max(0, porcentaje));
  }

  textoCuenta(): string {
    const total = this.restantes();
    const horas = Math.floor(total / 3600);
    const minutos = Math.floor((total % 3600) / 60);
    const segundos = total % 60;

    const mm = String(minutos).padStart(2, '0');
    const ss = String(segundos).padStart(2, '0');

    return horas > 0
      ? `${String(horas).padStart(2, '0')}:${mm}:${ss}`
      : `${mm}:${ss}`;
  }

  textoEstado(): string {
    switch (this.temporizador()?.estado) {
      case 'listo':
        return 'Preparado para comenzar';

      case 'en_marcha':
        return this.restantes() === 0
          ? 'Confirmando que ha terminado…'
          : 'En marcha';

      case 'pausado':
        return 'Pausado';

      case 'finalizado':
        return 'Tiempo terminado';

      default:
        return '';
    }
  }

  iniciar(): void {
    if (!this.habilitado() || this.ocupado()) return;

    this.prepararSonido();
    this.solicitar('iniciar');
  }

  pausar(): void {
    if (!this.habilitado() || this.ocupado()) return;

    this.solicitar('pausar');
  }

  ampliar(): void {
    if (!this.habilitado() || this.ocupado()) return;

    const texto = this.minutosExtra().trim();
    const minutos = Number(texto);

    if (
      texto === '' ||
      !Number.isInteger(minutos) ||
      minutos < 1 ||
      minutos > 1440
    ) {
      this.error.set(
        'Añade un número entero de minutos entre 1 y 1440.'
      );
      return;
    }

    this.prepararSonido();
    this.solicitar('ampliar', minutos);
  }

  reintentar(): void {
    if (!this.ocupado()) {
      this.solicitar('consultar');
    }
  }

  private solicitar(accion: Accion, minutos = 0): void {
    if (this.ocupado()) return;

    const preparacionId = this.preparacionId();
    const pasoId = this.pasoId();
    const contexto = this.contexto;

    this.ocupado.set(true);
    this.error.set('');
    this.bloqueado.emit(true);
    this.ultimaConsulta = performance.now();

    const peticion =
      accion === 'iniciar'
        ? this.servicio.iniciar(preparacionId, pasoId)
        : accion === 'pausar'
          ? this.servicio.pausar(preparacionId, pasoId)
          : accion === 'ampliar'
            ? this.servicio.ampliar(preparacionId, pasoId, minutos)
            : this.servicio.obtener(preparacionId, pasoId);

    this.peticion = peticion.subscribe({
      next: respuesta => {
        if (contexto !== this.contexto) return;

        const anterior = this.temporizador();
        const actual = respuesta.temporizador;

        this.horaServidor = new Date(
          respuesta.servidor_ahora
        ).getTime();

        this.referenciaLocal = performance.now();
        this.temporizador.set(actual);
        this.ocupado.set(false);

        if (!actual) {
          this.error.set(
            'No se encontró el temporizador de este paso.'
          );
          return;
        }

        this.restantes.set(actual.restantes_segundos);

        if (actual.estado !== 'finalizado') {
          this.avisoEmitido = false;
        }

        if (
          actual.estado === 'finalizado' &&
          anterior?.estado === 'en_marcha'
        ) {
          this.avisarFin();
        }

        this.bloqueado.emit(actual.estado !== 'finalizado');
        this.actualizarCuenta(false);
      },

      error: (err: HttpErrorResponse) => {
        if (contexto !== this.contexto) return;

        this.ocupado.set(false);

        this.error.set(
          err.status === 401
            ? 'Tu sesión ha caducado. Vuelve a iniciar sesión.'
            : err.error?.error ??
              'No se pudo actualizar el temporizador.'
        );
      },
    });
  }

  private actualizarCuenta(permitirConsulta = true): void {
    const temporizador = this.temporizador();

    if (!temporizador || temporizador.estado !== 'en_marcha') {
      return;
    }

    const ahora =
      this.horaServidor +
      (performance.now() - this.referenciaLocal);

    const fin = new Date(temporizador.termina_en!).getTime();

    const restantes = Math.min(
      temporizador.duracion_segundos,
      Math.max(0, Math.ceil((fin - ahora) / 1000))
    );

    this.restantes.set(restantes);

    if (restantes === 0) {
      this.avisarFin();
    }

    // Confirma el vencimiento con el backend y sincroniza periódicamente.
    const intervaloConsulta = restantes === 0 ? 5000 : 15000;

    if (
      permitirConsulta &&
      !this.ocupado() &&
      performance.now() - this.ultimaConsulta >= intervaloConsulta
    ) {
      this.solicitar('consultar');
    }
  }

  private prepararSonido(): void {
    try {
      this.audio ??= new AudioContext();
      void this.audio.resume().catch(() => {});
    } catch {
      // La cuenta y el aviso visual funcionan aunque no haya audio.
    }
  }

  private avisarFin(): void {
    if (this.avisoEmitido) return;

    this.avisoEmitido = true;

    if (!this.audio || this.audio.state !== 'running') {
      return;
    }

    try {
      const inicio = this.audio.currentTime;

      for (let i = 0; i < 3; i++) {
        const oscilador = this.audio.createOscillator();
        const volumen = this.audio.createGain();
        const instante = inicio + i * 0.35;

        oscilador.frequency.value = 880;

        volumen.gain.setValueAtTime(0.12, instante);
        volumen.gain.exponentialRampToValueAtTime(
          0.001,
          instante + 0.2
        );

        oscilador.connect(volumen);
        volumen.connect(this.audio.destination);

        oscilador.start(instante);
        oscilador.stop(instante + 0.22);

        oscilador.onended = () => {
          oscilador.disconnect();
          volumen.disconnect();
        };
      }
    } catch {
      // Mantiene disponible el aviso visual si falla el sonido.
    }
  }
}