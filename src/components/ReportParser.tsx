import React, { useState } from 'react';
import { Debtor, ParseReportResponse } from '../types';
import { FileUp, Sparkles, Plus, AlertCircle, HelpCircle, ClipboardCheck, Info } from 'lucide-react';

interface ReportParserProps {
  onDebtorsImported: (newDebtors: Omit<Debtor, 'id' | 'status' | 'scheduledTime' | 'lastSent'>[]) => void;
  showToast?: (message: string, type: 'success' | 'error' | 'info') => void;
}

export default function ReportParser({ onDebtorsImported, showToast }: ReportParserProps) {
  const [activeTab, setActiveTab] = useState<'ia' | 'csv' | 'manual'>('ia');
  const [rawText, setRawText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  
  // CSV Import State
  const [csvPreviewRows, setCsvPreviewRows] = useState<string[][]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState({
    nameCol: 0,
    phoneCol: 1,
    monthsCol: 2,
    totalCol: 3,
  });

  // Manual input state
  const [manualDebtor, setManualDebtor] = useState({
    name: '',
    phone: '',
    monthsStr: '',
    total: '',
  });

  // Predefined ugly reports for demo
  const handleLoadDemoReport = () => {
    const demoReport = `REPORTE ADMINISTRATIVO COLEGIO "SAN AGUSTÍN"
Emitido el: 18/06/2026 - Control Interno de Cobros

--- LISTA DE CARTERE VENCIDA GENERAL ---

Fila 1:
Representante: Carlos Eduardo Maldonado (Telf: +584143334444)
Detalle Mora:
* Abril: $65.00
* Mayo: $65.00
* Junio: $70.00
Subtotal Pendiente: $200.00

Fila 2:
Representante: Ingeniero Patricia Colmenares (Telf: 584125556677)
Detalle de deuda: Registra únicamente el mes de Junio por un arancel de $75.00 dólares.
Total acumulado: $75.00

Fila 3:
Representante: Señora Yelitza Briceño - Contacto WhatsApp: +584249991122
Deudora ordinaria de los meses: Marzo ($60), Abril ($60) y Mayo ($60).
Monto deudor total: $180.00

Fila 4:
José Ramón Guerra (Telf: 04169998877) tiene deudas en Mayo por $65.00 y Matricula de inscripción por $110.00.
Pendiente: $175.00

Por favor coordinar los recordatorios correspondientes a la brevedad.`;
    setRawText(demoReport);
    setErrorMessage('');
  };

  // 1. Submit Paste Report to Gemini backend
  const handleParseWithIA = async () => {
    if (!rawText.trim()) {
      setErrorMessage('Por favor, pega el texto del reporte para procesar.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    setStatusMessage('La IA de Gemini está analizando el texto del reporte...');

    const processLoadingMessages = [
      'Identificando nombres de representantes...',
      'Leyendo montos correspondientes a los meses...',
      'Extrayendo y normalizando números de WhatsApp...',
      'Calculando balances de deuda totales...',
      'Listo, estructurando base de datos deudora...'
    ];

    let messageIndex = 0;
    const interval = setInterval(() => {
      if (messageIndex < processLoadingMessages.length) {
        setStatusMessage(processLoadingMessages[messageIndex]);
        messageIndex++;
      }
    }, 1200);

    try {
      const response = await fetch('/api/parse-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText }),
      });

      const data: ParseReportResponse = await response.json();
      clearInterval(interval);

      if (data.success && data.debtors) {
        if (data.debtors.length === 0) {
          setErrorMessage('No pudimos extraer deudores de ese texto. Verifica el formato o ingresa los datos de forma manual.');
        } else {
          onDebtorsImported(data.debtors);
          setRawText('');
          setStatusMessage('');
          // Visual confirmation effect
          if (showToast) {
            showToast(`¡Éxito! Se han importado ${data.debtors.length} deudores del reporte.`, 'success');
          } else {
            alert(`¡Éxito! Se han importado ${data.debtors.length} deudores del reporte.`);
          }
        }
      } else {
        setErrorMessage(data.error || 'Ocurrió un error inesperado al procesar el reporte.');
      }
    } catch (error) {
      clearInterval(interval);
      console.error(error);
      setErrorMessage('Error de conexión con el servidor. Certifica que el servidor esté activo.');
    } finally {
      setIsLoading(false);
    }
  };

  // 2. CSV parsing helper
  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
      if (lines.length === 0) {
        setErrorMessage('El archivo CSV está vacío.');
        return;
      }

      // Detect separator (comma or semicolon)
      const firstLine = lines[0];
      const separator = firstLine.includes(';') ? ';' : ',';

      // Parse grid
      const grid = lines.map(line => {
        // Simple CSV splitter handles quotes loosely
        return line.split(separator).map(val => val.replace(/^["']|["']$/g, '').trim());
      });

      if (grid.length > 0) {
        setCsvHeaders(grid[0]);
        setCsvPreviewRows(grid.slice(1, 6)); // Preview up to 5 rows
        setErrorMessage('');
        
        // Auto-detect columns loosely by header labels index
        const loweredHeaders = grid[0].map(h => h.toLowerCase());
        const nameIdx = loweredHeaders.findIndex(h => h.includes('nom') || h.includes('rep') || h.includes('cli'));
        const phoneIdx = loweredHeaders.findIndex(h => h.includes('tel') || h.includes('cel') || h.includes('num') || h.includes('mov'));
        const monthsIdx = loweredHeaders.findIndex(h => h.includes('mes') || h.includes('mor') || h.includes('det') || h.includes('cue'));
        const totalIdx = loweredHeaders.findIndex(h => h.includes('tot') || h.includes('sal') || h.includes('pen') || h.includes('mon'));

        setMapping({
          nameCol: nameIdx !== -1 ? nameIdx : 0,
          phoneCol: phoneIdx !== -1 ? phoneIdx : 1,
          monthsCol: monthsIdx !== -1 ? monthsIdx : 2,
          totalCol: totalIdx !== -1 ? totalIdx : 3,
        });

        // Store grid data in window or state for submission
        (window as any)._pastedGrid = grid;
      }
    };
    reader.readAsText(file);
  };

  const handleImportCSVData = () => {
    const grid = (window as any)._pastedGrid as string[][];
    if (!grid || grid.length <= 1) {
      setErrorMessage('No hay datos o archivo válido cargado.');
      return;
    }

    try {
      const importedRows = grid.slice(1).map(row => {
        const name = row[mapping.nameCol] || 'Representante Desconocido';
        const phone = row[mapping.phoneCol] || '';
        const monthsStr = row[mapping.monthsCol] || '';
        
        // Split months nicely
        const monthlyDetails = monthsStr.split(/[,&/]/).filter(m => m.trim() !== '').map(m => {
          // Extract amount if present in month text (e.g., "Enero ($50)" or just "Enero: 50" or "Enero")
          const cleanMonth = m.replace(/[():$]/g, ' ').trim();
          const parts = cleanMonth.split(/\s+/);
          let monthName = cleanMonth;
          let amountVal = 0;
          
          if (parts.length > 1) {
            // Find if there is a number
            const numPart = parts.find(p => !isNaN(parseFloat(p)));
            if (numPart) {
              amountVal = parseFloat(numPart);
              monthName = parts.filter(p => p !== numPart).join(' ');
            }
          }
          return {
            month: monthName || 'General',
            amount: amountVal > 0 ? amountVal : 0
          };
        });

        const totalRaw = row[mapping.totalCol] || '0';
        const totalPending = parseFloat(totalRaw.replace(/[^0-9.]/g, '')) || 0;

        // If monthlyDetails is empty but there's a total, add a generic category
        const finalDetails = monthlyDetails.length > 0 ? monthlyDetails : [{ month: 'Pendiente', amount: totalPending }];

        return {
          name,
          phone,
          monthlyDetails: finalDetails,
          totalPending: totalPending > 0 ? totalPending : finalDetails.reduce((a, b) => a + b.amount, 0),
        };
      });

      onDebtorsImported(importedRows);
      setCsvPreviewRows([]);
      setCsvHeaders([]);
      (window as any)._pastedGrid = null;
      if (showToast) {
        showToast(`¡Éxito! Se importaron ${importedRows.length} registros del CSV.`, 'success');
      } else {
        alert(`¡Éxito! Se importaron ${importedRows.length} registros del CSV.`);
      }
    } catch (err: any) {
      setErrorMessage('Error al leer el mapeo del CSV: ' + err.message);
    }
  };

  // 3. Manual add debtor
  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const { name, phone, monthsStr, total } = manualDebtor;

    if (!name || !phone) {
      setErrorMessage('El nombre del representante y celular son requeridos.');
      return;
    }

    const totalVal = parseFloat(total) || 0;
    
    // Parse manual months text: e.g. "Mayo: 50, Junio: 60" or just "Mayo, Junio"
    const monthlyDetails = monthsStr.split(/[,;]/).map(m => {
      const parts = m.split(':');
      const monthName = parts[0].trim();
      const amount = parts[1] ? parseFloat(parts[1].trim()) : 0;
      return {
        month: monthName || 'Pendiente',
        amount: amount > 0 ? amount : 0
      };
    }).filter(detail => detail.month !== '');

    // If no individual amounts specified, distribute total
    const finalDetails = monthlyDetails.map(m => {
      if (m.amount === 0 && totalVal > 0 && monthlyDetails.length > 0) {
        return { ...m, amount: totalVal / monthlyDetails.length };
      }
      return m;
    });

    const debtorObj = {
      name,
      phone,
      monthlyDetails: finalDetails.length > 0 ? finalDetails : [{ month: 'Mora', amount: totalVal }],
      totalPending: totalVal > 0 ? totalVal : finalDetails.reduce((a, b) => a + b.amount, 0),
    };

    onDebtorsImported([debtorObj]);
    setManualDebtor({ name: '', phone: '', monthsStr: '', total: '' });
    setErrorMessage('');
    if (showToast) {
      showToast('Representante deudor añadido con éxito.', 'success');
    } else {
      alert('Representante deudor añadido con éxito.');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      {/* Header menu tabs */}
      <div className="border-b border-slate-100 bg-slate-50/50 p-2 flex gap-1.5">
        <button
          id="tab-import-ia"
          onClick={() => { setActiveTab('ia'); setErrorMessage(''); }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition ${
            activeTab === 'ia'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Sparkles className="w-4.5 h-4.5" />
          Importar con IA (Pegar Reporte)
        </button>

        <button
          id="tab-import-csv"
          onClick={() => { setActiveTab('csv'); setErrorMessage(''); }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition ${
            activeTab === 'csv'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileUp className="w-4.5 h-4.5" />
          Subir Archivo CSV
        </button>

        <button
          id="tab-import-manual"
          onClick={() => { setActiveTab('manual'); setErrorMessage(''); }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition ${
            activeTab === 'manual'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Plus className="w-4.5 h-4.5" />
          Carga Individual
        </button>
      </div>

      <div className="p-6">
        {/* Error Notification Alert */}
        {errorMessage && (
          <div className="mb-4 p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm flex gap-3 items-center">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* TAB 1: IA Gemini Parser */}
        {activeTab === 'ia' && (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div>
                <h4 className="font-semibold text-slate-800 text-base">Pegar Reporte de Facturas</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  Arroja reportes en formato TXT desarmados, listados de deudores mal alineados, capturas de texto o e-mails. Nuestra IA descifrará los montos y números telefónicos.
                </p>
              </div>
              <button
                id="btn-load-demo"
                onClick={handleLoadDemoReport}
                className="text-xs bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 transition font-medium cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Cargar Reporte de Ejemplo
              </button>
            </div>

            <div className="relative">
              <textarea
                id="txt-raw-report"
                className="w-full h-64 p-4 border border-slate-200 rounded-xl font-mono text-sm focus:ring-2 focus:ring-slate-900 focus:outline-none placeholder-slate-400 text-slate-700"
                placeholder="Pega aquí el reporte del sistema de cobros de tu colegio..."
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                disabled={isLoading}
              />
              {isLoading && (
                <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs rounded-xl flex flex-col items-center justify-center text-white space-y-4">
                  <div className="relative flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full border-t-2 border-r-2 border-indigo-400 animate-spin"></div>
                    <Sparkles className="w-5 h-5 text-indigo-400 absolute animate-pulse" />
                  </div>
                  <div className="text-center space-y-1 px-4">
                    <p className="font-semibold text-white tracking-wide text-sm">{statusMessage}</p>
                    <p className="text-xs text-indigo-200">Esto suele tardar menos de 10 segundos.</p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                id="btn-trigger-parse-ia"
                onClick={handleParseWithIA}
                disabled={isLoading}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold text-sm px-6 py-3 rounded-xl shadow-sm hover:shadow transition inline-flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4.5 h-4.5" />
                Procesar Reporte con IA
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: CSV Importer */}
        {activeTab === 'csv' && (
          <div className="space-y-6">
            <div>
              <h4 className="font-semibold text-slate-800 text-base">Importar Hoja de Cálculo (CSV)</h4>
              <p className="text-slate-400 text-xs mt-0.5">
                Carga un archivo tipo CSV delimitado por comas o punto y coma exportado desde Excel o Google Sheets.
              </p>
            </div>

            {csvPreviewRows.length === 0 ? (
              <div className="border-2 border-dashed border-slate-200 hover:border-slate-300 transition duration-150 rounded-2xl p-8 text-center bg-slate-50/50">
                <input
                  type="file"
                  id="csv-file-input"
                  accept=".csv"
                  className="hidden"
                  onChange={handleCSVUpload}
                />
                <label htmlFor="csv-file-input" className="cursor-pointer flex flex-col items-center space-y-3">
                  <div className="p-4 bg-white border border-slate-100 rounded-2xl shadow-xs text-slate-500">
                    <FileUp className="w-8 h-8" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-sm font-semibold text-indigo-600 block hover:underline">Selecciona un archivo CSV</span>
                    <span className="text-xs text-slate-400 block">o arrástralo directamente aquí en formato UTF-8</span>
                  </div>
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs text-slate-600 space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-slate-800">
                    <Info className="w-4 h-4 text-indigo-600" />
                    <span>Asigna qué columna del CSV representa cada dato:</span>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-1">
                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700 block">Representante:</label>
                      <select
                        value={mapping.nameCol}
                        onChange={(e) => setMapping({ ...mapping, nameCol: parseInt(e.target.value) })}
                        className="w-full bg-white p-2 border border-slate-200 rounded-lg text-xs"
                      >
                        {csvHeaders.map((h, i) => (
                          <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700 block">Celular / WhatsApp:</label>
                      <select
                        value={mapping.phoneCol}
                        onChange={(e) => setMapping({ ...mapping, phoneCol: parseInt(e.target.value) })}
                        className="w-full bg-white p-2 border border-slate-200 rounded-lg text-xs"
                      >
                        {csvHeaders.map((h, i) => (
                          <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700 block">Meses Deuda:</label>
                      <select
                        value={mapping.monthsCol}
                        onChange={(e) => setMapping({ ...mapping, monthsCol: parseInt(e.target.value) })}
                        className="w-full bg-white p-2 border border-slate-200 rounded-lg text-xs"
                      >
                        {csvHeaders.map((h, i) => (
                          <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700 block">Deuda Total ($):</label>
                      <select
                        value={mapping.totalCol}
                        onChange={(e) => setMapping({ ...mapping, totalCol: parseInt(e.target.value) })}
                        className="w-full bg-white p-2 border border-slate-200 rounded-lg text-xs"
                      >
                        {csvHeaders.map((h, i) => (
                          <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Grid Preview */}
                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100 font-semibold text-slate-700">
                        {csvHeaders.map((header, idx) => (
                          <th key={idx} className="p-3">
                            {header}
                            <span className="block text-[9px] font-mono font-normal text-slate-400">Columna {idx + 1}</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {csvPreviewRows.map((row, rowIdx) => (
                        <tr key={rowIdx} className="border-b border-slate-50 hover:bg-slate-50/50">
                          {row.map((val, cellIdx) => (
                            <td key={cellIdx} className="p-3 text-slate-600 truncate max-w-[200px]">{val}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-between items-center pt-2">
                  <button
                    onClick={() => { setCsvPreviewRows([]); setCsvHeaders([]); }}
                    className="text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Remover CSV cargado
                  </button>

                  <button
                    id="btn-import-csv"
                    onClick={handleImportCSVData}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition cursor-pointer"
                  >
                    Importar Representantes de Filas
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Manual insertion */}
        {activeTab === 'manual' && (
          <form onSubmit={handleManualAdd} className="space-y-4">
            <div>
              <h4 className="font-semibold text-slate-800 text-base">Ingresar un Deudor Manualmente</h4>
              <p className="text-slate-400 text-xs mt-0.5">Ideal para registrar un nuevo alumno o representante que no vino en el lote principal de reportes arancelarios.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="manual-name" className="text-xs font-semibold text-slate-700">Nombre del Representante <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  id="manual-name"
                  className="w-full p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  placeholder="Ej: Laura Sofía Castillo"
                  value={manualDebtor.name}
                  onChange={(e) => setManualDebtor({ ...manualDebtor, name: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="manual-phone" className="text-xs font-semibold text-slate-700">Celular WhatsApp <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  id="manual-phone"
                  className="w-full p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  placeholder="Ej: 584120001111 (con código de país)"
                  value={manualDebtor.phone}
                  onChange={(e) => setManualDebtor({ ...manualDebtor, phone: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="manual-months" className="text-xs font-semibold text-slate-700">Meses en Mora (Separa con comas e ingresa montos opcionalmente con dos puntos)</label>
                <input
                  type="text"
                  id="manual-months"
                  className="w-full p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  placeholder="Ej: Mayo:60, Junio:65 o Mayo, Junio"
                  value={manualDebtor.monthsStr}
                  onChange={(e) => setManualDebtor({ ...manualDebtor, monthsStr: e.target.value })}
                />
                <span className="text-[10px] text-slate-400 block mt-0.5">Si no provees montos individuales, se dividirá el monto total entre los meses.</span>
              </div>

              <div className="space-y-1">
                <label htmlFor="manual-total" className="text-xs font-semibold text-slate-700">Monto Total Pendiente ($)</label>
                <input
                  type="number"
                  id="manual-total"
                  className="w-full p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  placeholder="Ej: 125.00"
                  value={manualDebtor.total}
                  onChange={(e) => setManualDebtor({ ...manualDebtor, total: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                id="btn-trigger-add-manual"
                className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Registrar Deudor
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
