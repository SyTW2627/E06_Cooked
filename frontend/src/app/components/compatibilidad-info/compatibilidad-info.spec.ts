import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CompatibilidadInfo } from './compatibilidad-info';

describe('CompatibilidadInfo', () => {
  let component: CompatibilidadInfo;
  let fixture: ComponentFixture<CompatibilidadInfo>;

  const preparar = async () => {
    await TestBed.configureTestingModule({
      imports: [CompatibilidadInfo],
    }).compileComponents();

    fixture = TestBed.createComponent(CompatibilidadInfo);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };
  beforeEach(preparar);

  async function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    await preparar();
  }

  it('inicializa y representa correctamente los pesos predeterminados y actualiza los porcentajes y las barras al modificar los inputs', async () => {
    {
      const elemento = fixture.nativeElement as HTMLElement;

      expect(component).toBeTruthy();
      expect(component.pesoNutricional).toBe(70);
      expect(component.pesoAfinidad).toBe(30);

      expect(elemento.textContent).toContain(
        '¿Cómo calculamos tu compatibilidad?'
      );
      expect(elemento.textContent).toContain('70 % Similitud nutricional');
      expect(elemento.textContent).toContain('30 % Afinidad personal');

      expect(
        elemento.querySelector<HTMLElement>('.peso-nutricional')?.style.width
      ).toBe('70%');

      expect(
        elemento.querySelector<HTMLElement>('.peso-afinidad')?.style.width
      ).toBe('30%');
    }

    await reiniciar();

    {
      fixture.componentRef.setInput('pesoNutricional', 80);
      fixture.componentRef.setInput('pesoAfinidad', 20);
      fixture.detectChanges();

      const elemento = fixture.nativeElement as HTMLElement;

      expect(component.pesoNutricional).toBe(80);
      expect(component.pesoAfinidad).toBe(20);

      expect(elemento.textContent).toContain('80 % Similitud nutricional');
      expect(elemento.textContent).toContain('20 % Afinidad personal');

      expect(
        elemento.querySelector<HTMLElement>('.peso-nutricional')?.style.width
      ).toBe('80%');

      expect(
        elemento.querySelector<HTMLElement>('.peso-afinidad')?.style.width
      ).toBe('20%');
    }
  }, 15_000);
});