import { Component } from '@angular/core';
import { ViewChild } from '@angular/core';
import { OrderLabelComponent } from '../components/order-label/order-label.component';
import { ZplPrinterService } from '../services/zpl-printer.service';
import { environment } from 'src/environments/environment';
import { ToastController } from '@ionic/angular';

@Component({
  selector: 'app-tab1',
  templateUrl: 'tab1.page.html',
  styleUrls: ['tab1.page.scss']
})
export class Tab1Page {

  // ZPL final generado (editable si el usuario quiere ajustar manualmente)
  // Plantilla base con placeholders. Se puede editar por el usuario.
  public equiquetaTemplate: string = '';
  public equiqueta: string = '^XA^PR8,8,8^LH03,0^FS^LL1583^MD10^MNY^BY4,3.0^FO50,100^BCR,256,N,N,N,A^FR^FD63300022272539401235104^FS^FO760,115^ADR,17,9^CI28^FR^FD056380001 ALMACENES J. BIEDMA^FS^FO740,115^ADR,17,9^CI28^FR^FDCARRETERA DE CIRCUNVALACIÓN, 37^FS^FO720,115^ADR,17,9^CI28^FR^FD23400 ÚBEDA^FS^FO720,460^ADR,17,9^CI28^FR^FDTelf:953751622^FS^FO650,115^AQR,47,9^CI28^FR^FDJUAN MANUEL CANO PAREDES^FS^FO460,115^AQR,130,132^CI28^FR^FD23510^FS^FO395,30^AQR,50,9^CI28^FR^FDTORREBLASCOPEDRO^FS^FO445,30^ASR,50,70^CI28^FR^FDJAEN 230^FS^FO690,670^ADR,17,9^CI28^FR^FDATT:JUAN MANUEL CANO PAREDES^FS^FO622,115^ADR,40,9^CI28^FR^FDCL FEDERICO GARCIA LORCA, 35^FS^FO585,115^ADR,40,9^CI28^FR^FDNINGUNA^FS^FO713,115^GB0,1080,2^FS^FO351,656^GB0,425,2^FS^FO628,656^GB0,550,2^FS^FO448,656^GB0,550,2^FS^FO711,700^ADR,27,9^CI28^FDREF: bf85ed28-7625-47e1-a^FS^FO330,30^AQR,50,40^CI28^FDC.B:63300022272539401235104^FS^FO380,30^ADR,20,9^CI28^FDBUL.CLI:^FS^FO51,900^GB300,0,2^FS^FO351,655^GB450,0,2^FS^FO280,900^GB0,180,2^FS^FO220,900^GB0,180,2^FS^FO160,900^GB0,180,2^FS^FO50,900^GB0,180,2^FS^FO20,905^ADR,17,9^CI28^FDFECHA:^FS^FO20,980^AQR,17,9^CI28^FD09/09/25^FS^FO51,1080^GB300,0,2^FS^FO740,700^AQR,50,40^CI28^FR^FDEXP:6330002227253948^FS^FO260,920^ADR,17,9^CI28^FDPESO:^FS^FO230,920^AQR,17,9^CI28^FD3 Kgs.^FS^FO320,920^ADR,17,9^CI28^FDBULTOS:^FS^FO290,920^AQR,17,9^CI28^FD01 DE 01^FS^FO130,920^ADR,17,9^CI28^FDREEMBOLSO:^FS^FO200,920^ADR,17,9^CI28^FDTIPO PORTES :^FS^FO170,920^AQR,17,9^CI28^FDPAGADO^FS^FO60,925^APR,57,42^CI28^FD0 Eur.^FS^FO390,680^ADR,45,25^CI28^FR^FD63 - PAQ24^FS^FO630,670^ADR,40,9^CI28^FD^FS^FO345,680^ADR,45,25^CI28^FD^FS^PQ1,0,0,N^XZ'
  orderId = '';
  customerName = '';
  printerName = '';
  weight = '';
  parcels = '';
  reference = '';
  // Impresora de red por IP/puerto (RAW 9100)
  printerIp = '';
  printerPort: number = 9100;
  private readonly STORAGE_IP_KEY = 'preferredPrinterIp';
  private readonly STORAGE_PORT_KEY = 'preferredPrinterPort';
  printers: string[] = [];
  previewOpen = false;
  previewZpl = '';
  previewImgUrl: string | null = null;
  previewLoading = false;
  previewDpmm: number = 8; // 8, 12, 24
  previewSize: string = '4x6'; // WxH en pulgadas

  @ViewChild('labelRef') labelRef?: OrderLabelComponent;

  constructor(private zplPrinter: ZplPrinterService, private toastCtrl: ToastController) {
    //this.equiqueta = '';
    // Plantilla inicial con placeholders mínimos requeridos por el usuario (ORDER_ID, CUSTOMER_NAME)
    this.equiquetaTemplate = 'XA^PR8,8,8^LH03,0^FS^LL1100^MD10^MNY^BY3,2.5' +
      '^FO40,80^A0R,40,40^FDPedido:^FS^FO100,80^A0R,40,40^FD{{ORDER_ID}}^FS' +
      '^FO200,80^A0R,40,40^FDCliente:^FS^FO260,80^A0R,40,40^FD{{CUSTOMER_NAME}}^FS' +
      '^FO380,60^BCR,160,N,N,N,A^FD{{ORDER_ID}}^FS' +
      '^FO40,400^A0R,30,30^FDRef:^FS^FO90,400^A0R,30,30^FD{{REFERENCE}}^FS' +
      '^FO40,520^A0R,30,30^FDPeso:^FS^FO100,520^A0R,30,30^FD{{WEIGHT}}^FS' +
      '^FO40,640^A0R,30,30^FDBultos:^FS^FO130,640^A0R,30,30^FD{{PARCELS}}^FS' +
      '^FO40,760^A0R,30,30^FDFecha:^FS^FO120,760^A0R,30,30^FD{{DATE}}^FS' +
      '^FO40,880^GB720,0,3^FS' +
      '^FO600,60^A0R,30,30^FDImpreso con App^FS' +
      '^PQ1,0,0,N^XZ';
   // this.regenerarDesdePlantilla();
    // Inicializa BrowserPrint (listado básico) si está disponible
    if (window.BrowserPrint) {
      window.BrowserPrint.getLocalDevices((devices: any[]) => {
        this.printers = devices.filter((d: any) => d.deviceType === 'printer' || d.deviceType === 'printer-thermal')
          .map((d: any) => d.name || d.uid).filter((v: string) => !!v);
        if (!this.printerName && this.printers.length) {
          this.printerName = this.printers[0];
        }
      }, (err: any) => console.error('BrowserPrint error:', err));
    }
    // Inicializa QZ Tray si está disponible
    if (window.qz) {
      window.qz.websocket.connect().then(() => {
        console.log('QZ Tray conectado');
      }).catch((err: any) => {
        console.error('QZ Tray error:', err);
      });
    } else {
      console.warn('QZ Tray no está disponible en window');
    }

    // Cargar IP/puerto persistidos
    try {
      const ip = localStorage.getItem(this.STORAGE_IP_KEY);
      if (ip) this.printerIp = ip;
      const p = localStorage.getItem(this.STORAGE_PORT_KEY);
      if (p) {
        const n = Number(p);
        if (!Number.isNaN(n) && n > 0) this.printerPort = n;
      }
    } catch { /* ignore */ }

  }

  print() {

    this.labelRef?.printLabel();
  }

  printZPL() {
    if (!this.equiquetaTemplate) return;
    // Generar archivo .zpl para enviar a impresora térmica (Zebra) mediante driver RAW o utilidades externas.
    const blob = new Blob([this.equiquetaTemplate], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `etiqueta-${this.orderId || 'pedido'}.zpl`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async printZPLDirect() {
    //if (!this.equiqueta) return;
    // Asegura que los placeholders están reemplazados justo antes de enviar
    const zpl = this.equiquetaTemplate || '';
    if (this.printerName) this.zplPrinter.setPreferredPrinter(this.printerName);
    const result = await this.zplPrinter.print(zpl, { printerName: this.printerName });
    this.equiquetaTemplate = zpl;
    if (result.ok) {
      this.presentToast(`Impreso vía ${result.method}`, 'success');
    } else {
      this.presentToast(`Error (${result.method}): ${result.message || 'falló'}`, 'danger');
    }
  }

  // Impresión directa a IP/puerto mediante proxy local HTTP -> TCP
  async printZPLToIp() {
  const zpl = this.equiqueta  || '';
    if (!zpl) return;
    if (!this.printerIp) {
      this.presentToast('IP de impresora requerida', 'warning');
      return;
    }
    const port = Number(this.printerPort) || 9100;
    console.log('Enviando a IP', this.printerIp, port);
    try {
  // Persistir IP/puerto antes de enviar
  this.guardarIpPuerto(false);
      const base = environment.printProxyBase && environment.printProxyBase.trim()
        ? environment.printProxyBase.trim()
        : `http://${location.hostname}:3001`;
      const res = await fetch(`${base}/print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: this.printerIp, port, data: zpl })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        this.presentToast('Enviado a la impresora IP', 'success');
      } else {
        this.presentToast(`Error IP: ${json.error || res.statusText}`, 'danger');
      }
    } catch (e: any) {
      this.presentToast('Proxy no disponible. Inicia npm run print-proxy', 'danger');
    }
  }

  guardarIpPuerto(showToast: boolean = true) {
    try {
      if (this.printerIp) localStorage.setItem(this.STORAGE_IP_KEY, this.printerIp);
      if (this.printerPort) localStorage.setItem(this.STORAGE_PORT_KEY, String(this.printerPort));
      if (showToast) this.presentToast('IP/Puerto guardados');
    } catch {
      if (showToast) this.presentToast('No se pudieron guardar IP/puerto', 'warning');
    }
  }

  guardarImpresora() {
    if (this.printerName) {
      this.zplPrinter.setPreferredPrinter(this.printerName);
      this.presentToast('Impresora preferida guardada');
    }
  }

  // Previsualización en modal
  openPreview() {
  this.previewZpl = this.equiqueta || this.buildZpl();
    this.previewOpen = true;
  this.previewImgUrl = null;
  this.renderPreviewImage();
  }

  closePreview() {
    this.previewOpen = false;
    if (this.previewImgUrl) {
      URL.revokeObjectURL(this.previewImgUrl);
      this.previewImgUrl = null;
    }
  }

  async copyPreview() {
    try {
      await navigator.clipboard.writeText(this.previewZpl);
      this.presentToast('ZPL copiado al portapapeles', 'success');
    } catch {
      this.presentToast('No se pudo copiar', 'warning');
    }
  }

  downloadPreview() {
    const blob = new Blob([this.previewZpl], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `etiqueta-${this.orderId || 'pedido'}.zpl`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async renderPreviewImage() {
    try {
      this.previewLoading = true;
  const zpl = this.equiqueta || this.buildZpl();
      const dpmm = this.previewDpmm; // 8, 12, 24
      const size = this.previewSize; // ej: 4x6
      const url = `https://api.labelary.com/v1/printers/${dpmm}dpmm/labels/${size}/0/`;
      const res = await fetch(url, { method: 'POST', headers: { 'Accept': 'image/png' , 'Content-Type': 'application/x-www-form-urlencoded'}, body: zpl });
      if (!res.ok) throw new Error(`Labelary ${res.status}`);
      const blob = await res.blob();
      if (this.previewImgUrl) URL.revokeObjectURL(this.previewImgUrl);
      this.previewImgUrl = URL.createObjectURL(blob);
    } catch (e) {
      console.error(e);
      this.presentToast('No se pudo renderizar la vista previa (Labelary)', 'warning');
    } finally {
      this.previewLoading = false;
    }
  }

  // Construye ZPL reemplazando placeholders en la plantilla
  buildZpl(): string {
    let zpl = this.equiquetaTemplate || '';
    const map: Record<string, string> = {
      ORDER_ID: this.orderId || 'SIN_ID',
      CUSTOMER_NAME: this.customerName || 'SIN_CLIENTE',
      DATE: new Date().toLocaleDateString('es-ES'),
  WEIGHT: this.weight || '-',
  PARCELS: this.parcels || '-',
  REFERENCE: this.reference || '-',
    };
    for (const key of Object.keys(map)) {
      const value = map[key];
      zpl = zpl.replace(new RegExp('\\{\\{' + key + '\\}\\}', 'g'), value);
    }
    return zpl;
  }

  regenerarDesdePlantilla() {
    this.equiquetaTemplate = this.buildZpl();
  }

  private async presentToast(message: string, color: string = 'primary') {
    const t = await this.toastCtrl.create({ message, duration: 2000, color });
    t.present();
  }

}
