import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Receta } from '../../models/receta';
import { RecetasService } from '../../services/recetas.service';

interface Estado {
  cargando: boolean;
  error: string | null;
  receta: Receta | null;
}

@Component({
  selector: 'app-receta-detalle',
  imports: [RouterLink],
  templateUrl: './receta-detalle.html',
  styleUrl: './receta-detalle.scss',
})
export class RecetaDetalle {
  private route = inject(ActivatedRoute);
  private recetas = inject(RecetasService);

  readonly dificultades: Record<string, string> = {
    facil: 'Fácil',
    media: 'Media',
    dificil: 'Difícil',
  };

  readonly estado = toSignal(
    this.route.paramMap.pipe(
      map((params) => Number(params.get('id'))),
      switchMap((id) =>
        this.recetas.obtener(id).pipe(
          map((receta): Estado => ({ cargando: false, error: null, receta })),
          catchError((err) =>
            of<Estado>({
              cargando: false,
              error: err.status === 404 ? 'Receta no encontrada' : 'No se pudo cargar la receta',
              receta: null,
            }),
          ),
          startWith<Estado>({ cargando: true, error: null, receta: null }),
        ),
      ),
    ),
    { initialValue: { cargando: true, error: null, receta: null } as Estado },
  );
}