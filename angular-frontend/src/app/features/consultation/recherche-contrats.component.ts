import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ContratDto, ContratService } from '../../core/services/contrat.service';

@Component({
  selector: 'app-recherche-contrats',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="p-6 bg-white border border-slate-200 rounded-lg">
      <div class="flex flex-wrap gap-3 mb-4">
        <input [(ngModel)]="query" placeholder="N° police ou souscripteur" class="border px-3 py-2 rounded text-sm" />
        <button (click)="charger()" class="px-4 py-2 bg-slate-900 text-white rounded text-sm">Rechercher</button>
      </div>
      <table class="w-full text-sm border-collapse">
        <thead>
          <tr class="border-b border-slate-200 text-left text-slate-500">
            <th class="py-2">Police</th>
            <th class="py-2">Produit</th>
            <th class="py-2">Souscripteur</th>
            <th class="py-2 text-right">Prime TTC</th>
            <th class="py-2">Statut</th>
          </tr>
        </thead>
        <tbody>
          @for (c of contrats(); track c.id) {
            <tr class="border-b border-slate-100">
              <td class="py-2 font-mono">{{ c.numeroPolice }}</td>
              <td class="py-2">{{ c.produitCode }}</td>
              <td class="py-2">{{ c.souscripteurNom }}</td>
              <td class="py-2 text-right font-mono">{{ c.primeTtc | number:'1.3-3' }} TND</td>
              <td class="py-2">{{ c.statut }}</td>
            </tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class RechercheContratsComponent implements OnInit {
  private contratService = inject(ContratService);
  contrats = signal<ContratDto[]>([]);
  query = '';

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    this.contratService.rechercher({ q: this.query }).subscribe((rows) => this.contrats.set(rows));
  }
}
