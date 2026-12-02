import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ContratService, ContratDto } from '../../core/services/contrat.service';

@Component({
  selector: 'app-souscription',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="p-6 max-w-4xl mx-auto bg-white border border-slate-200 rounded-lg">
      <h2 class="text-xl font-semibold text-slate-900 mb-4">
        Nouvelle souscription — {{ produitCode() }}
      </h2>
      <form (ngSubmit)="soumettre()" class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input [(ngModel)]="form.souscripteurNom" name="nom" placeholder="Nom complet" required class="border p-2 rounded" />
        <input [(ngModel)]="form.souscripteurCin" name="cin" placeholder="CIN / RC" required class="border p-2 rounded" />
        <input [(ngModel)]="form.souscripteurTel" name="tel" placeholder="Téléphone" required class="border p-2 rounded" />
        <input [(ngModel)]="form.ribBancaire" name="rib" placeholder="RIB bancaire (24 chiffres)" required class="border p-2 rounded font-mono" />
        <input [(ngModel)]="form.dateEffet" name="effet" type="date" required class="border p-2 rounded" />
        <input [(ngModel)]="form.dateEcheance" name="echeance" type="date" required class="border p-2 rounded" />
        <input [(ngModel)]="form.capitalAssure" name="capital" type="number" placeholder="Capital assuré" required class="border p-2 rounded" />
        <input [(ngModel)]="form.primeNette" name="prime" type="number" placeholder="Prime nette" required class="border p-2 rounded" />
        <div class="md:col-span-2 flex justify-end">
          <button type="submit" class="px-5 py-2 bg-blue-700 text-white rounded font-medium">
            Enregistrer la police
          </button>
        </div>
      </form>
      @if (policeCreee()) {
        <p class="mt-4 text-sm text-emerald-700 font-medium">
          Police créée : {{ policeCreee()?.numeroPolice }} (Prime TTC : {{ policeCreee()?.primeTtc | number:'1.3-3' }} TND)
        </p>
      }
    </section>
  `,
})
export class SouscriptionComponent {
  private route = inject(ActivatedRoute);
  private contratService = inject(ContratService);

  produitCode = signal<ContratDto['produitCode']>('ASSISTANCE_VOYAGE');
  policeCreee = signal<ContratDto | null>(null);

  form: ContratDto = {
    produitCode: 'ASSISTANCE_VOYAGE',
    souscripteurNom: '',
    souscripteurCin: '',
    souscripteurTel: '',
    ribBancaire: '',
    dateEffet: '2026-12-01',
    dateEcheance: '2027-11-30',
    capitalAssure: 150000,
    primeNette: 850,
    montantEncaisse: 0,
  };

  constructor() {
    const param = this.route.snapshot.paramMap.get('produit');
    if (param === 'INCENDIE' || param === 'UNIVERSITY_INVESTI' || param === 'ASSISTANCE_VOYAGE') {
      this.produitCode.set(param);
      this.form.produitCode = param;
    }
  }

  soumettre(): void {
    this.contratService.souscrire(this.form).subscribe((res) => this.policeCreee.set(res));
  }
}
