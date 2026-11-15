function validarCamposPerfil(datos) {
    if (
        datos === null ||
        typeof datos !== 'object' ||
        Array.isArray(datos)
    ) {
        return 'Debes enviar un objeto JSON con los datos del perfil.';
    }

    const camposPermitidos = [
        'nombre_visible',
        'nombre_usuario',
        'avatar_url'
    ];

    const camposRecibidos = Object.keys(datos);

    if (camposRecibidos.length === 0) {
        return 'Debes indicar al menos un campo para modificar.';
    }

    const hayCamposNoPermitidos = camposRecibidos.some(
        campo => !camposPermitidos.includes(campo)
    );

    if (hayCamposNoPermitidos) {
        return 'Solo puedes modificar el nombre visible, el nombre de usuario y la foto.';
    }

    return null;
}

export function prepararCambiosPerfil(datos) {
    const errorCampos = validarCamposPerfil(datos);

    if (errorCampos) {
        return { error: errorCampos };
    }

    const cambios = {};

    if (Object.hasOwn(datos, 'nombre_visible')) {
        if (typeof datos.nombre_visible !== 'string') {
            return { error: 'El nombre visible debe ser un texto.' };
        }

        const nombreVisible = datos.nombre_visible.trim();

        if (nombreVisible.length === 0 || nombreVisible.length > 100) {
            return {
                error: 'El nombre visible debe tener entre 1 y 100 caracteres.'
            };
        }

        cambios.nombre_visible = nombreVisible;
    }

    if (Object.hasOwn(datos, 'nombre_usuario')) {
        if (typeof datos.nombre_usuario !== 'string') {
            return { error: 'El nombre de usuario debe ser un texto.' };
        }

        const nombreUsuario = datos.nombre_usuario.trim().toLowerCase();

        if (!/^[a-z0-9_.-]{3,50}$/.test(nombreUsuario)) {
            return {
                error: 'El nombre de usuario debe tener entre 3 y 50 caracteres: letras sin tildes, números, puntos, guiones o guiones bajos.'
            };
        }

        cambios.nombre_usuario = nombreUsuario;
    }

    if (Object.hasOwn(datos, 'avatar_url')) {
        if (datos.avatar_url === null) {
            cambios.avatar_url = null;
        } else {
            if (
                typeof datos.avatar_url !== 'string' ||
                datos.avatar_url.trim().length > 2048
            ) {
                return {
                    error: 'La foto debe ser una URL de hasta 2048 caracteres.'
                };
            }

            let url;

            try {
                url = new URL(datos.avatar_url.trim());
            } catch {
                return { error: 'Introduce una URL válida para la foto.' };
            }

            if (
                !['http:', 'https:'].includes(url.protocol) ||
                url.username ||
                url.password
            ) {
                return {
                    error: 'La URL de la foto debe usar http o https y no incluir credenciales.'
                };
            }

            cambios.avatar_url = url.href;
        }
    }

    return { cambios };
}