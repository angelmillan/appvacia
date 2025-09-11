import { Component, ElementRef, Input, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { QRCodeModule } from 'angularx-qrcode';

@Component({
  selector: 'app-order-label',
  standalone: true,
  templateUrl: './order-label.component.html',
  styleUrls: ['./order-label.component.scss'],
  imports: [CommonModule, QRCodeModule],
})
export class OrderLabelComponent {
  @Input() orderId = '';
  @Input() customerName = '';

  @ViewChild('printArea', { static: false }) printArea?: ElementRef<HTMLDivElement>;

  printLabel() {
    const content = this.printArea?.nativeElement?.innerHTML ?? '';
    const win = window.open('', '_blank', 'width=400,height=600');
    if (!win) return;
    const style = `
      <style>
        body { font-family: -apple-system, Segoe UI, Roboto, sans-serif; margin: 0; padding: 12px; }
        .label { width: 72mm; min-height: 40mm; padding: 8px; box-sizing: border-box; }
        h2 { margin: 0 0 6px 0; font-size: 16px; }
        .meta { font-size: 14px; margin-bottom: 8px; }
        .qr { margin-top: 8px; }
        @media print { @page { size: auto; margin: 6mm; } }
      </style>
    `;
    win.document.open();
    win.document.write(`<!doctype html><html><head><meta charset="utf-8">${style}</head><body>${content}</body></html>`);
    win.document.close();
    // Delay to allow QR to render iframes/canvas, then print
    setTimeout(() => {
      win.focus();
      win.print();
      win.close();
    }, 250);
  }
}
