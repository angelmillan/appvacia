import { Injectable } from '@angular/core';

declare global {
  interface Window {
    BrowserPrint?: any; // Zebra BrowserPrint SDK
    qz?: any; // QZ Tray object
  }
}

@Injectable({ providedIn: 'root' })
export class ZplPrinterService {

  private preferredPrinter?: string; // Nombre elegido por el usuario
  private readonly STORAGE_KEY = 'preferredPrinter';
  private qzConfigured = false;
  private qzCertPem?: string;
  private qzSignEndpoint?: string;

  constructor() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) this.preferredPrinter = stored;
    } catch { /* ignore */ }
  }

  setPreferredPrinter(name: string) {
    this.preferredPrinter = name?.trim() || undefined;
  try { if (this.preferredPrinter) localStorage.setItem(this.STORAGE_KEY, this.preferredPrinter); } catch { /* ignore */ }
  }

  getPreferredPrinter() { return this.preferredPrinter; }

  async listBrowserPrintPrinters(): Promise<string[]> {
    if (!window.BrowserPrint) return [];
    try {
      const devices = await this.getBrowserPrintDevices();
      return devices.filter((d: any) => d.deviceType === 'printer' || d.deviceType === 'printer-thermal')
        .map((d: any) => d.name || d.uid || 'printer');
    } catch {
      return [];
    }
  }

  async ensureQzConnected(): Promise<boolean> {
    if (!window.qz) return false;
    if (!window.qz.websocket.isActive()) {
      try { await window.qz.websocket.connect(); } catch { return false; }
    }
    return true;
  }

  initQzSecurityStubs() {
    if (!window.qz) return;
    if (window.qz.security?.setCertificatePromise) {
      window.qz.security.setCertificatePromise(() => Promise.resolve('-----BEGIN CERTIFICATE-----\nMIIF...FAKE...==\n-----END CERTIFICATE-----'));
    }
    if (window.qz.security?.setSignaturePromise) {
      window.qz.security.setSignaturePromise((toSign: string) => {
        // En producción firmar con clave privada. Aquí devolvemos cadena vacía.
        return Promise.resolve('');
      });
    }
  }

  /**
   * Configura la seguridad real de QZ Tray.
   * certificatePem: certificado público (PEM) que QZ usa para validar.
   * signEndpoint: endpoint backend que firma (POST JSON { data: string }) y devuelve { signature: string }.
   */
  configureQzSecurity(certificatePem: string, signEndpoint: string) {
    this.qzCertPem = certificatePem;
    this.qzSignEndpoint = signEndpoint;
    this.qzConfigured = false; // forzar re-configuración
  }

  private applyQzSecurityIfNeeded() {
    if (!window.qz || this.qzConfigured || !this.qzCertPem || !this.qzSignEndpoint) return;
    if (window.qz.security?.setCertificatePromise) {
      window.qz.security.setCertificatePromise(() => Promise.resolve(this.qzCertPem));
    }
    if (window.qz.security?.setSignaturePromise) {
      window.qz.security.setSignaturePromise((toSign: string) => this.fetchSignature(toSign));
    }
    this.qzConfigured = true;
  }

  private async fetchSignature(data: string): Promise<string> {
    if (!this.qzSignEndpoint) return '';
    try {
      const res = await fetch(this.qzSignEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data })
      });
      if (!res.ok) return '';
      const json = await res.json();
      return json.signature || '';
    } catch {
      return '';
    }
  }

  async listQzPrinters(): Promise<string[]> {
    if (!window.qz) return [];
    const ok = await this.ensureQzConnected();
    if (!ok) return [];
    // QZ no expone directamente "lista completa" sin plugin adicional; usamos find() de comodín si disponible
    if (window.qz.printers?.find) {
      try {
        // Truco: buscar con cadena vacía a veces retorna default; retornamos default solamente
        const def = await window.qz.printers.getDefault();
        return def ? [def] : [];
      } catch { return []; }
    }
    return [];
  }

  async print(zpl: string, opts: { printerName?: string } = {}): Promise<{ ok: boolean; method: string; message?: string; }>{
    if (!zpl) return { ok: false, method: 'none', message: 'ZPL vacío' };
    const target = opts.printerName || this.preferredPrinter;

    // 1. BrowserPrint (si existe y tal vez coincide el nombre)
    if (window.BrowserPrint) {
      try {
        const devices = await this.getBrowserPrintDevices();
        let printer = devices.find((d: any) => target && (d.name === target || d.uid === target));
        if (!printer) {
          printer = devices.find((d: any) => d.deviceType === 'printer') || devices[0];
        }
        if (printer) {
          printer.send(zpl);
          return { ok: true, method: 'BrowserPrint' };
        }
      } catch (e: any) {
        // continúa a QZ
      }
    }

    // 2. QZ Tray
    if (window.qz) {
      try {
        await this.ensureQzConnected();
        // Si se configuró seguridad real la aplicamos; si no, stubs.
        if (this.qzCertPem && this.qzSignEndpoint) {
          this.applyQzSecurityIfNeeded();
        } else {
          this.initQzSecurityStubs();
        }
        const printerName = target || (await window.qz.printers.getDefault?.());
        const config = window.qz.configs.create(printerName || null, { encoding: 'raw', dataType: 'raw' });
        await window.qz.print(config, [{ type: 'raw', data: zpl }]);
        return { ok: true, method: 'QZ Tray' };
      } catch (e: any) {
        return { ok: false, method: 'QZ Tray', message: e?.message || 'Error en QZ Tray' };
      }
    }

    // 3. Fallback
    try {
      const win = window.open('', '_blank', 'width=600,height=400');
      if (!win) return { ok: false, method: 'fallback', message: 'Popup bloqueado' };
      win.document.write(`<pre>${this.escapeHtml(zpl)}</pre>`);
      win.document.close();
      setTimeout(() => { win.print(); win.close(); }, 200);
      return { ok: true, method: 'fallback', message: 'Impresión textual (no ZPL real)' };
    } catch (e: any) {
      return { ok: false, method: 'fallback', message: 'No se pudo abrir ventana' };
    }
  }

  private getBrowserPrintDevices(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      try {
        window.BrowserPrint.getLocalDevices((devices: any[]) => resolve(devices), (err: any) => reject(err));
      } catch (e) {
        reject(e);
      }
    });
  }

  private escapeHtml(text: string) {
    const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
    return text.replace(/[&<>]/g, c => map[c]);
  }
}
