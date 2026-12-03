import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgbNavModule } from '@ng-bootstrap/ng-bootstrap';

import { EspecialesComponent } from './especiales/especiales.component';
import { FeriadosComponent } from './feriados/feriados.component';
import { HorarioBaseComponent } from './horario-base/horario-base.component';
import { HorarioVendedoresComponent } from './horario-vendedores/horario-vendedores.component';
import { JornadasComponent } from './jornadas/jornadas.component';

/** Consola admin de horarios y jornadas de los vendedores. */
@Component({
  selector: 'app-horarios',
  imports: [RouterLink, NgbNavModule, HorarioBaseComponent, HorarioVendedoresComponent, FeriadosComponent, EspecialesComponent, JornadasComponent],
  templateUrl: './horarios.component.html',
  styleUrl: './horarios.component.scss'
})
export class HorariosComponent {
  activa = 1;
}
