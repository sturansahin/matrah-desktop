import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AccountingService, MockGibEnvelope, accountingError } from '../../core/accounting/accounting.service';

@Component({
  selector: 'app-mock-gib-panel',
  imports: [MatButtonModule],
  styleUrl: './accounting.scss',
  template: `
    <section class="panel">
      <div class="totals"><h2>Mock GİB Zarfı</h2>
        @if (envelope(); as current) {
          @if (current.statusCode !== 1300) {
            <button mat-stroked-button type="button" (click)="advance(current)" [disabled]="busy()">Mock durumu ilerlet</button>
          }
        } @else {
          <button mat-stroked-button type="button" (click)="send()" [disabled]="busy()">Mock GİB’e gönder</button>
        }
      </div>
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      @if (envelope(); as current) {
        <p role="status">Zarf durumu {{ current.statusCode }}</p>
        <div class="table-scroll"><table>
          <thead><tr><th>Kod</th><th>Olay</th><th>Zaman (UTC)</th></tr></thead>
          <tbody>@for (event of current.history; track event.statusCode) {
            <tr><td>{{ event.statusCode }}</td><td>{{ event.message }}</td><td>{{ event.occurredAtUtc }}</td></tr>
          }</tbody>
        </table></div>
      } @else if (busy()) {
        <p role="status">Mock zarf kontrol ediliyor…</p>
      }
    </section>
  `,
})
export class MockGibPanelComponent implements OnInit {
  private readonly api = inject(AccountingService);
  private readonly destroyRef = inject(DestroyRef);
  readonly invoiceId = input.required<string>();
  readonly envelope = signal<MockGibEnvelope | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');

  async ngOnInit(): Promise<void> {
    await this.load();
    if (!this.destroyRef.destroyed) {
      const timer = window.setInterval(() => {
        const row = this.envelope();
        if (row && row.statusCode !== 1300 && !this.busy()) void this.load();
      }, 3000);
      this.destroyRef.onDestroy(() => window.clearInterval(timer));
    }
  }

  private load(): Promise<void> {
    return this.run(async () => {
      try {
        this.envelope.set(await this.api.mockEnvelope(this.invoiceId()));
      } catch (error) {
        if (!(error instanceof HttpErrorResponse) || error.status !== 404) throw error;
      }
    });
  }

  send(): Promise<void> {
    return this.run(async () => this.envelope.set(await this.api.sendMockInvoice(this.invoiceId())));
  }

  advance(envelope: MockGibEnvelope): Promise<void> {
    return this.run(async () => {
      try {
        this.envelope.set(await this.api.advanceMockEnvelope(envelope.id, envelope.statusCode));
      } catch (error) {
        if (error instanceof HttpErrorResponse && error.status === 409) {
          this.envelope.set(await this.api.mockEnvelope(this.invoiceId()));
        } else {
          throw error;
        }
      }
    });
  }

  private async run(operation: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    try {
      await operation();
    } catch (error) {
      this.error.set(accountingError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
