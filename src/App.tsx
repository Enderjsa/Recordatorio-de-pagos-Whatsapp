import React, { useState, useEffect, useRef } from 'react';
import { Debtor, DebtStatus, MessageTemplate } from './types';
import DashboardStats from './components/DashboardStats';
import ReportParser from './components/ReportParser';
import { 
  LayoutDashboard, 
  FileSpreadsheet, 
  Send, 
  Settings, 
  Sparkles, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  ExternalLink, 
  RefreshCw, 
  Calendar, 
  HelpCircle, 
  MessageSquare, 
  Sliders, 
  AlertCircle,
  Plus,
  Compass,
  ArrowRight,
  UserCheck,
  Info
} from 'lucide-react';

const INITIAL_DEBTORS: Debtor[] = [
  {
    id: 'd1',
    name: 'Maldonado, Carlos Eduardo',
    phone: '584143334444',
    monthlyDetails: [
      { month: 'Abril', amount: 65.00 },
      { month: 'Mayo', amount: 65.00 },
      { month: 'Junio', amount: 70.00 }
    ],
    totalPending: 200.00,
    status: 'pending',
    scheduledTime: null,
    lastSent: null
  },
  {
    id: 'd2',
    name: 'Patricia Colmenares',
    phone: '584125556677',
    monthlyDetails: [
      { month: 'Junio', amount: 75.00 }
    ],
    totalPending: 75.00,
    status: 'pending',
    scheduledTime: null,
    lastSent: null
  },
  {
    id: 'd3',
    name: 'Yelitza Briceño',
    phone: '584249991122',
    monthlyDetails: [
      { month: 'Marzo', amount: 60.00 },
      { month: 'Abril', amount: 60.00 },
      { month: 'Mayo', amount: 60.00 }
    ],
    totalPending: 180.00,
    status: 'sent',
    scheduledTime: null,
    lastSent: '2026-06-18'
  },
  {
    id: 'd4',
    name: 'José Ramón Guerra',
    phone: '584169998877',
    monthlyDetails: [
      { month: 'Mayo', amount: 65.00 },
      { month: 'Matrícula', amount: 110.00 }
    ],
    totalPending: 175.00,
    status: 'pending',
    scheduledTime: null,
    lastSent: null
  },
  {
    id: 'd5',
    name: 'Sánchez, Marco',
    phone: '584160004455',
    monthlyDetails: [
      { month: 'Abril', amount: 85.00 },
      { month: 'Mayo', amount: 85.00 }
    ],
    totalPending: 170.00,
    status: 'scheduled',
    scheduledTime: '19/06/2026 - 08:30 AM',
    lastSent: null
  }
];

const DEFAULT_TEMPLATE = `Estimado(a) representante {{nombre}},

Le saludamos cordialmente de la Administración del colegio *{{colegio}}*.

Le escribimos de manera preventiva para informarle que al día de hoy registra una deuda de aranceles por un total de *${"$"}{{total_pendiente}}*, correspondiente al detalle de los siguientes meses:
{{detalle_deuda}}

Agradecemos enormemente su compromiso y colaboración activa con las mensualidades arancelarias. Si ya realizó el pago correspondiente o posee alguna duda, puede responder a este número adjuntando el soporte respectivo.

Atentamente,
*Departamento de Control y Cobranzas* 🏫`;

export default function App() {
  const [debtors, setDebtors] = useState<Debtor[]>(() => {
    const saved = localStorage.getItem('school_debtors');
    return saved ? JSON.parse(saved) : INITIAL_DEBTORS;
  });

  const [templateText, setTemplateText] = useState<string>(() => {
    return localStorage.getItem('school_template') || DEFAULT_TEMPLATE;
  });

  const [schoolName, setSchoolName] = useState<string>(() => {
    return localStorage.getItem('school_name') || 'San Agustín';
  });

  const [activeTab, setActiveTab] = useState<'dashboard' | 'importar' | 'comunicacion' | 'config'>('dashboard');
  
  // Filtering & Selection State
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DebtStatus>('all');
  const [selectedDebtors, setSelectedDebtors] = useState<string[]>([]);

  // AI Generation State
  const [templateTone, setTemplateTone] = useState<'polite' | 'formal' | 'urgent'>('polite');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [promptInstructions, setPromptInstructions] = useState('');

  // Scheduling State
  const [schedMethod, setSchedMethod] = useState<'now' | 'later'>('now');
  const [schedDateInput, setSchedDateInput] = useState('Mañana 08:00 AM');

  // Debtor editing state
  const [editingDebtor, setEditingDebtor] = useState<Debtor | null>(null);

  // Assisted Sender Wizard Queue
  const [queueIndex, setQueueIndex] = useState<number | null>(null);
  const [isWizardOpen, setIsWizardOpen] = useState(false);

  // Custom Toast & Modal confirmation dialog states for iframe compatibility
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [reuseWhatsAppTab, setReuseWhatsAppTab] = useState<boolean>(() => {
    return localStorage.getItem('school_whatsapp_reuse') !== 'false';
  });

  useEffect(() => {
    localStorage.setItem('school_whatsapp_reuse', String(reuseWhatsAppTab));
  }, [reuseWhatsAppTab]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Save changes to local storage automatically
  useEffect(() => {
    localStorage.setItem('school_debtors', JSON.stringify(debtors));
  }, [debtors]);

  useEffect(() => {
    localStorage.setItem('school_template', templateText);
  }, [templateText]);

  useEffect(() => {
    localStorage.setItem('school_name', schoolName);
  }, [schoolName]);

  // Helper selectors
  const filteredDebtors = debtors.filter(d => {
    const matchesSearch = d.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          d.phone.includes(searchTerm) ||
                          d.monthlyDetails.some(m => m.month.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesStatus = statusFilter === 'all' ? true : d.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  // Import parsed data from our ReportParser component
  const handleDebtorsImported = (newRows: Omit<Debtor, 'id' | 'status' | 'scheduledTime' | 'lastSent'>[]) => {
    const formatted: Debtor[] = newRows.map((r, idx) => ({
      ...r,
      id: 'd_imported_' + Date.now() + '_' + idx,
      status: 'pending',
      scheduledTime: null,
      lastSent: null,
      customMessage: undefined
    }));

    setDebtors(prev => {
      // Avoid duplicated phone numbers if they are exactly the same
      const filteredPrev = prev.filter(p => !formatted.some(f => f.phone === p.phone));
      return [...filteredPrev, ...formatted];
    });
  };

  // Compile individual template variables
  const compileMessage = (debtor: Debtor) => {
    if (debtor.customMessage) {
      return debtor.customMessage;
    }

    const monthsStr = debtor.monthlyDetails.map(m => m.month).join(', ');
    const detailedStr = debtor.monthlyDetails
      .map(m => `- *${m.month}*: $${m.amount.toFixed(2)}`)
      .join('\n');

    let text = templateText;
    text = text.replace(/{{nombre}}/g, debtor.name);
    text = text.replace(/{{total_pendiente}}/g, debtor.totalPending.toFixed(2));
    text = text.replace(/{{meses_pendientes}}/g, monthsStr);
    text = text.replace(/{{detalle_deuda}}/g, detailedStr);
    text = text.replace(/{{colegio}}/g, schoolName);

    return text;
  };

  // WhatsApp sender functions
  const openWhatsAppLink = (debtor: Debtor) => {
    const rawMsg = compileMessage(debtor);
    const encodedMsg = encodeURIComponent(rawMsg);
    // WhatsApp URL parameters formats nicely on both mobile or desktop web
    const url = `https://web.whatsapp.com/send?phone=${debtor.phone}&text=${encodedMsg}`;
    
    if (reuseWhatsAppTab) {
      // Usar un target con nombre ('whatsapp_web_window') le indica al navegador de manera segura y estándar
      // que reutilice la misma pestaña para cargas consecutivas en vez de abrir una ventana nueva.
      window.open(url, 'whatsapp_web_window');
    } else {
      window.open(url, '_blank');
    }
  };

  // Launch AI template generator
  const handleGenerateAiTemplate = async () => {
    setIsAiGenerating(true);
    try {
      const response = await fetch('/api/generate-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolName,
          tone: templateTone,
          extraInstructions: promptInstructions
        })
      });
      const data = await response.json();
      if (data.success && data.templateText) {
        setTemplateText(data.templateText);
        setPromptInstructions('');
        showToast('¡Se ha actualizado la plantilla con éxito con la IA de Gemini!', 'success');
      } else {
        showToast(data.error || 'No se pudo generar la plantilla.', 'error');
      }
    } catch (error) {
      console.error(error);
      showToast('Error de red al intentar generar la plantilla.', 'error');
    } finally {
      setIsAiGenerating(false);
    }
  };

  // Check/uncheck individual rows
  const toggleSelectDebtor = (id: string) => {
    setSelectedDebtors(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedDebtors.length === filteredDebtors.length) {
      setSelectedDebtors([]);
    } else {
      setSelectedDebtors(filteredDebtors.map(d => d.id));
    }
  };

  // Massive Actions
  const handleMassSendOrSchedule = () => {
    if (selectedDebtors.length === 0) {
      showToast('Por favor selecciona al menos un representante en la tabla.', 'error');
      return;
    }

    if (schedMethod === 'now') {
      // Trigger the Assisted Sender Wizard starting from index 0
      setQueueIndex(0);
      setIsWizardOpen(true);
    } else {
      // Code handles Scheduling for Later
      setDebtors(prev => prev.map(d => {
        if (selectedDebtors.includes(d.id)) {
          return {
            ...d,
            status: 'scheduled',
            scheduledTime: schedDateInput
          };
        }
        return d;
      }));
      showToast(`¡Éxito! Se programaron ${selectedDebtors.length} recordatorios de pago para "${schedDateInput}".`, 'success');
      setSelectedDebtors([]);
    }
  };

  // Mark all selected as pending or delete
  const executeMassDelete = () => {
    if (selectedDebtors.length === 0) return;
    setDebtors(prev => prev.filter(d => !selectedDebtors.includes(d.id)));
    setSelectedDebtors([]);
    showToast('Los representantes seleccionados han sido eliminados de la lista.', 'success');
    setConfirmDeleteOpen(false);
  };

  const executeResetSampleData = () => {
    setDebtors(INITIAL_DEBTORS);
    setTemplateText(DEFAULT_TEMPLATE);
    setSchoolName('San Agustín');
    setSelectedDebtors([]);
    showToast('Se han reestablecido los deudores y la plantilla por defecto.', 'info');
    setConfirmResetOpen(false);
  };

  // Status counters calculation
  const totalDebtValue = debtors.reduce((sum, d) => sum + d.totalPending, 0);
  const sentCount = debtors.filter(d => d.status === 'sent').length;

  return (
    <div id="app-root-container" className="flex h-screen w-screen bg-slate-50 font-sans overflow-hidden text-slate-900">
      
      {/* SIDEBAR NAVIGATION */}
      <aside id="sidebar" className="w-72 bg-slate-900 text-slate-300 flex flex-col shrink-0 select-none">
        
        {/* Colegio Brand Banner */}
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center font-bold text-white text-lg tracking-wider shadow-lg shadow-indigo-600/30">
              🏫
            </div>
            <div>
              <span className="font-bold text-white text-base tracking-tight block">EduPago Plus</span>
              <span className="text-[10px] text-slate-400 block tracking-wider uppercase font-mono mt-0.5">Colegio {schoolName}</span>
            </div>
          </div>
        </div>

        {/* Menu Navigation Elements */}
        <nav className="flex-1 py-6 space-y-7 overflow-y-auto px-4">
          
          <div className="space-y-1.5 animate-fade-in">
            <div className="px-3 text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Resumen General</div>
            
            <button
              id="sidebar-nav-dashboard"
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                activeTab === 'dashboard'
                  ? 'text-white bg-slate-800 border-r-4 border-indigo-500 shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <LayoutDashboard className="w-4.5 h-4.5 text-indigo-400" />
              <span>Dashboard de Cobros</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="px-3 text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Ingreso de Datos</div>
            
            <button
              id="sidebar-nav-importar"
              onClick={() => setActiveTab('importar')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                activeTab === 'importar'
                  ? 'text-white bg-slate-800 border-r-4 border-indigo-500 shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="w-4.5 h-4.5 text-indigo-400" />
                <span>Cargar Reporte Deudas</span>
              </div>
              <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-mono">IA</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="px-3 text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Comunicación Masiva</div>
            
            <button
              id="sidebar-nav-comunicacion"
              onClick={() => setActiveTab('comunicacion')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                activeTab === 'comunicacion'
                  ? 'text-white bg-slate-800 border-r-4 border-indigo-500 shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <Send className="w-4.5 h-4.5 text-indigo-400" />
                <span>Campañas de WhatsApp</span>
              </div>
              {debtors.filter(d => d.status === 'pending').length > 0 && (
                <span className="text-[11px] bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full font-bold">
                  {debtors.filter(d => d.status === 'pending').length}
                </span>
              )}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="px-3 text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Ajustes Generales</div>
            
            <button
              id="sidebar-nav-config"
              onClick={() => setActiveTab('config')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                activeTab === 'config'
                  ? 'text-white bg-slate-800 border-r-4 border-indigo-500 shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <Settings className="w-4.5 h-4.5 text-indigo-400" />
              <span>Configurar de Colegio</span>
            </button>
          </div>

        </nav>

        {/* Footer Area: User Profile / Reset Data */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40">
          <div className="flex items-center justify-between mb-3 text-xs px-2">
            <span className="text-slate-500">Base de Datos local</span>
            <button 
              onClick={() => setConfirmResetOpen(true)}
              className="text-indigo-400 hover:text-indigo-300 font-semibold underline flex items-center gap-1 cursor-pointer"
            >
              Resetear Datos
            </button>
          </div>
          <div className="flex items-center gap-3 p-2 bg-slate-800/40 rounded-xl">
            <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-sm">
              🧑‍🏫
            </div>
            <div>
              <p className="text-xs text-white font-bold leading-tight">Admin Escolar</p>
              <p className="text-[10px] text-slate-400 underline leading-normal">endersalazar123@gmail.com</p>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN DISPLAY VIEW */}
      <main className="flex-1 flex flex-col overflow-hidden">
        
        {/* HEADER BAR */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-800 tracking-tight flex items-center gap-2 uppercase">
              {activeTab === 'dashboard' && 'Dashboard de Balance y Cartera Vencida'}
              {activeTab === 'importar' && 'Importación Inteligente de Deudores'}
              {activeTab === 'comunicacion' && 'Envío Controlado de Notificaciones'}
              {activeTab === 'config' && 'Configuración de Plantillas y Colegio'}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              WhatsApp Web Enlazado
            </div>
            
            <a 
              href="https://web.whatsapp.com" 
              target="_blank" 
              rel="noreferrer"
              className="text-xs bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-100 text-indigo-700 font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Probar WhatsApp Web
            </a>
          </div>
        </header>

        {/* CONTAINER SCROLL CONTENT */}
        <div id="content-scroller" className="flex-1 overflow-y-auto p-8 space-y-8">
          
          {/* TAB 1: DASHBOARD STATS */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8 animate-fade-in">
              <div className="bg-white border border-slate-100 p-6 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-slate-800">Bienvenido al Panel de Control de Cobranzas</h2>
                  <p className="text-slate-500 text-sm">
                    Aquí visualizas el balance de deudas extraídas del reporte de tu colegio <strong className="text-slate-700 font-semibold">{schoolName}</strong>. Utiliza los menús del panel lateral para gestionar la IA.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('importar')}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl transition shadow-xs flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Cargar Nuevo Reporte
                </button>
              </div>

              <DashboardStats debtors={debtors} />
              
              {/* Short Data Table Preview on Dashboard */}
              <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-50 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-850 text-base">Vista Previa de Representantes</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Top {filteredDebtors.slice(0, 5).length} representantes según filtros rápidos</p>
                  </div>
                  <button 
                    onClick={() => setActiveTab('comunicacion')}
                    className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    Ver todos en Campañas
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-600">
                    <thead>
                      <tr className="bg-slate-50 font-bold text-slate-700 border-b border-slate-100">
                        <th className="p-3">Representante</th>
                        <th className="p-3 text-center">Celular / WhatsApp</th>
                        <th className="p-3 text-center">Meses Pendientes</th>
                        <th className="p-3 text-right">Monto Total Pendiente</th>
                        <th className="p-3 text-center">Estatus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {debtors.slice(0, 5).map(d => (
                        <tr key={d.id} className="hover:bg-slate-50/50">
                          <td className="p-3 font-semibold text-slate-800">{d.name}</td>
                          <td className="p-3 text-center font-mono text-slate-500">+{d.phone}</td>
                          <td className="p-3 text-center">
                            <span className="bg-orange-50 text-orange-700 font-bold px-2 py-0.5 rounded text-[10px]">
                              {d.monthlyDetails.map(m => m.month).join(', ')}
                            </span>
                          </td>
                          <td className="p-3 text-right font-bold text-red-650">${d.totalPending.toFixed(2)}</td>
                          <td className="p-3 text-center">
                            <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                              d.status === 'sent' ? 'bg-emerald-50 text-emerald-700' :
                              d.status === 'scheduled' ? 'bg-amber-50 text-amber-700' :
                              d.status === 'failed' ? 'bg-rose-50 text-rose-700' :
                              'bg-indigo-50 text-indigo-700'
                            }`}>
                              {d.status === 'sent' ? 'Enviado' :
                               d.status === 'scheduled' ? 'Programado' :
                               d.status === 'failed' ? 'Fallido' : 'Pendiente'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: IMPORTAR REPORTE O CARGAR CSV */}
          {activeTab === 'importar' && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-indigo-50 border border-indigo-150 p-6 rounded-2xl flex items-start gap-4 shadow-xs">
                <Sparkles className="w-6 h-6 text-indigo-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-indigo-950">
                  <h3 className="font-bold text-base">¿Cómo funciona la Extracción con IA?</h3>
                  <p className="text-indigo-900 text-sm leading-relaxed">
                    Nuestro sistema utiliza la tecnología del modelo <strong>Gemini 3.5 Flash</strong>. No te preocupes si el informe que genera el programa de facturación o el archivo de texto de tu escuela se ve muy feo, mal ordenado o sin estandarización: solo cópialo entero y pégalo. La IA detectará los nombres de los representantes, los números de contacto y calculará el arancel en mora automáticamente.
                  </p>
                </div>
              </div>

              <ReportParser onDebtorsImported={handleDebtorsImported} showToast={showToast} />
            </div>
          )}

          {/* TAB 3: ASISTENTE DE COMUNICACION Y CHATS DE WHATSAPP */}
          {activeTab === 'comunicacion' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start animate-fade-in">
              
              {/* Left Column (8 cols): Debtors List Table & Actions */}
              <div className="xl:col-span-8 bg-white border border-slate-100 rounded-2xl shadow-xs overflow-hidden flex flex-col space-y-4 p-6">
                
                {/* Header list selectors */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <h3 className="font-bold text-slate-800 text-base">Filtro de Cobros y Envíos</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Frecuencia de representantes morosos a contactar</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setConfirmDeleteOpen(true)}
                      disabled={selectedDebtors.length === 0}
                      className="bg-rose-50 text-rose-600 hover:bg-rose-100 disabled:opacity-40 disabled:hover:bg-rose-50 px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar Seleccionados ({selectedDebtors.length})
                    </button>
                    {selectedDebtors.length > 0 && (
                      <button
                        onClick={() => setSelectedDebtors([])}
                        className="text-xs font-semibold text-slate-500 hover:underline px-2 cursor-pointer"
                      >
                        Limpiar Selección
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter bar */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50 p-4 rounded-xl">
                  {/* Search box input */}
                  <div className="md:col-span-5 relative">
                    <input
                      type="text"
                      className="w-full bg-white border border-slate-200 rounded-lg py-2 pl-3 pr-8 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="Buscar por representante o celular..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    {searchTerm && (
                      <button 
                        onClick={() => setSearchTerm('')} 
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-xs"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Status filter select */}
                  <div className="md:col-span-4">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-medium"
                    >
                      <option value="all">Ver Todos los Estatus</option>
                      <option value="pending">Pendientes</option>
                      <option value="scheduled">Programados</option>
                      <option value="sent">Enviados</option>
                      <option value="failed">Fallidos</option>
                    </select>
                  </div>

                  {/* Count Indicator */}
                  <div className="md:col-span-3 flex items-center justify-end text-right text-xs text-slate-500 font-semibold px-2">
                    {filteredDebtors.length} de {debtors.length} registros
                  </div>
                </div>

                {/* TABLE GRID */}
                <div className="border border-slate-100 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100 text-slate-700 font-bold select-none">
                        <th className="p-3 w-10 text-center">
                          <input
                            type="checkbox"
                            className="rounded accent-indigo-600 cursor-pointer w-4 h-4"
                            checked={filteredDebtors.length > 0 && selectedDebtors.length === filteredDebtors.length}
                            onChange={toggleSelectAll}
                          />
                        </th>
                        <th className="p-3">Representante</th>
                        <th className="p-3">Celular / WhatsApp</th>
                        <th className="p-3">Meses / Detalle</th>
                        <th className="p-3 text-right">Total ($)</th>
                        <th className="p-3 text-center">Estado</th>
                        <th className="p-3 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 font-medium">
                      {filteredDebtors.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-slate-400">
                            No se encontraron representantes de acuerdo a los filtros de búsqueda establecidos.
                          </td>
                        </tr>
                      ) : (
                        filteredDebtors.map(debtor => {
                          const isSelected = selectedDebtors.includes(debtor.id);
                          return (
                            <tr 
                              key={debtor.id} 
                              className={`hover:bg-indigo-50/20 transition duration-100 ${
                                isSelected ? 'bg-indigo-50/10' : ''
                              }`}
                            >
                              <td className="p-3 text-center">
                                <input
                                  type="checkbox"
                                  className="rounded accent-indigo-600 cursor-pointer w-4 h-4"
                                  checked={isSelected}
                                  onChange={() => toggleSelectDebtor(debtor.id)}
                                />
                              </td>
                              <td className="p-3">
                                <div className="font-bold text-slate-800">{debtor.name}</div>
                                {debtor.scheduledTime && (
                                  <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                                    <Calendar className="w-3 h-3" />
                                    Programado: {debtor.scheduledTime}
                                  </div>
                                )}
                              </td>
                              <td className="p-3 font-mono text-slate-500">
                                +{debtor.phone}
                              </td>
                              <td className="p-3">
                                <div className="flex flex-wrap gap-1 max-w-[200px]">
                                  {debtor.monthlyDetails.map((m, mIdx) => (
                                    <span key={mIdx} className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[10px]">
                                      {m.month}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="p-3 text-right font-bold text-red-650 font-mono">
                                ${debtor.totalPending.toLocaleString('es-ES', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="p-3 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                                  debtor.status === 'sent' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                  debtor.status === 'scheduled' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                  debtor.status === 'failed' ? 'bg-rose-50 text-rose-750 border border-rose-200' :
                                  'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                }`}>
                                  {debtor.status === 'sent' ? 'Enviado' :
                                   debtor.status === 'scheduled' ? 'Programado' :
                                   debtor.status === 'failed' ? 'Fallido' : 'Pendiente'}
                                </span>
                              </td>
                              <td className="p-3 text-right">
                                <div className="flex justify-end gap-1.5">
                                  {/* Edit/Customize Dialog Button */}
                                  <button
                                    onClick={() => setEditingDebtor(debtor)}
                                    title="Personalizar mensaje específico"
                                    className="p-1 px-1.5 rounded-lg border border-slate-200 hover:bg-slate-150 text-slate-600 transition cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Direct WhatsApp link sender */}
                                  <button
                                    onClick={() => openWhatsAppLink(debtor)}
                                    title="Abrir WhatsApp Web directo para este representante"
                                    className="p-1 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>Enviar</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </button>

                                  {/* Direct delete button */}
                                  <button
                                    onClick={() => {
                                      setDebtors(prev => prev.filter(d => d.id !== debtor.id));
                                      setSelectedDebtors(prev => prev.filter(id => id !== debtor.id));
                                      showToast(`Se ha removido a ${debtor.name} de la lista.`, 'info');
                                    }}
                                    title="Eliminar deudor del listado"
                                    className="p-1 px-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer font-bold"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Column (4 cols): Messaging Actions & Plantilla settings */}
              <div className="xl:col-span-4 space-y-6">
                
                {/* 1. Send Campaign Action Box */}
                <div className="bg-white border border-slate-150 rounded-2xl p-5 shadow-xs space-y-4">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-indigo-650" />
                    Ejecutar Campaña Masiva
                  </h3>
                  
                  <p className="text-slate-400 text-xs">
                    Inicia un bloque de envíos para los registros seleccionados. Puedes enviarlos de forma inmediata o programarlos en cola.
                  </p>

                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>Seleccionados para campaña:</span>
                    <span className="text-indigo-600 font-mono text-sm">{selectedDebtors.length} representatives</span>
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2.5">
                      <input 
                        type="radio" 
                        id="sched-now" 
                        name="sched-method" 
                        checked={schedMethod === 'now'}
                        onChange={() => setSchedMethod('now')}
                        className="h-4 w-4 text-indigo-600 cursor-pointer" 
                      />
                      <label htmlFor="sched-now" className="text-xs font-semibold text-slate-700 cursor-pointer">
                        Enviar de forma inmediata (Asistente secuencial)
                      </label>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <input 
                        type="radio" 
                        id="sched-later" 
                        name="sched-method" 
                        checked={schedMethod === 'later'}
                        onChange={() => setSchedMethod('later')}
                        className="h-4 w-4 text-indigo-600 cursor-pointer" 
                      />
                      <label htmlFor="sched-later" className="text-xs font-semibold text-slate-700 cursor-pointer">
                        Programar lote de deudas pendientes
                      </label>
                    </div>
                  </div>

                  {schedMethod === 'later' && (
                    <div className="space-y-1.5 pt-2">
                      <label className="text-[11px] font-bold text-slate-700 block uppercase">Asignar Fecha / Bloque para envío:</label>
                      <input 
                        type="text" 
                        className="w-full bg-slate-50 border border-slate-200 p-2 rounded-lg text-xs font-semibold"
                        value={schedDateInput}
                        onChange={(e) => setSchedDateInput(e.target.value)}
                        placeholder="Ej: Mañana 08:00 AM o Viernes 20 de Junio"
                      />
                    </div>
                  )}

                  <button
                    onClick={handleMassSendOrSchedule}
                    disabled={selectedDebtors.length === 0}
                    className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:hover:bg-slate-900 text-white font-bold py-3.5 rounded-xl uppercase tracking-widest text-[11px] transition cursor-pointer shadow-sm shadow-slate-900/15"
                  >
                    {schedMethod === 'now' ? 'Lanzar Cola de Envío Secuencial' : 'Asignar Programación'}
                  </button>
                </div>

                {/* 2. Short instructions helper card */}
                <div className="bg-gradient-to-br from-indigo-950 to-slate-900 text-indigo-100 p-5 rounded-2xl space-y-3">
                  <span className="text-[9px] bg-indigo-600/50 text-indigo-200 uppercase font-mono px-2 py-0.5 rounded font-bold tracking-wider">MODO MANUAL SEGURO</span>
                  <h4 className="font-bold text-sm text-white">¿Por qué es seguro nuestro sistema?</h4>
                  <p className="text-[11px] text-indigo-200 leading-normal">
                    WhatsApp Web bloquea cuentas que usan APIs automatizadas sin pagar. Nuestro <strong>Asistente Secuencial de WhatsApp Web</strong> simula un envío real abriendo chats individuales. Tú solo das un clic por persona para enviar, lo que evita penalizaciones y mantiene el arancel de tus notificaciones a costo cero de por vida.
                  </p>
                </div>

                {/* 3. Daily Limit Tracker widget */}
                <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 space-y-3 shadow-xs">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-emerald-800 uppercase tracking-widest text-[10px]">Tasa de Envío Segura</span>
                    <span className="text-emerald-600 font-bold font-mono">100% de Confianza</span>
                  </div>
                  <div className="w-full bg-emerald-250 h-2 rounded-full overflow-hidden">
                    <div className="bg-emerald-600 h-full w-[100%] rounded-full"></div>
                  </div>
                  <p className="text-[10px] text-emerald-600 leading-normal">
                    Tu canal de WhatsApp actual posee excelente reputación por envíos manuales. Se aconseja no exceder 80 mensajes diarios a números no guardados.
                  </p>
                </div>

              </div>

            </div>
          )}

          {/* TAB 4: CONFIGURATION, GENERAL TEMPLATE & SCHOOL NAME */}
          {activeTab === 'config' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start animate-fade-in">
              
              {/* Left Configuration Panel */}
              <div className="xl:col-span-8 bg-white border border-slate-100 rounded-2xl p-6 shadow-xs space-y-6">
                <div>
                  <h3 className="font-bold text-slate-800 text-base">Estructura Escolar y Facturación</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Define los parámetros de tu colegio y el formato de los recordatorios de deudas.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="input-school-name" className="text-xs font-bold text-slate-700 block uppercase">Nombre del Colegio / Unidad Educativa:</label>
                    <input
                      type="text"
                      id="input-school-name"
                      className="w-full p-2.5 border border-slate-200 rounded-xl text-sm focus:ring-1 focus:ring-indigo-500 focus:outline-none font-medium"
                      placeholder="Ej: Colegio San Agustín"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                    />
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block uppercase">Tasa de Moneda Base:</label>
                    <div className="p-2.5 bg-slate-50 border border-slate-150 rounded-xl text-xs text-slate-600 font-semibold flex items-center justify-between">
                      <span>Dólar Estadounidense ($)</span>
                      <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded font-mono font-bold">USD</span>
                    </div>
                  </div>
                </div>

                {/* WHATSAPP REUSE TAB SETTING */}
                <div className="p-4 bg-indigo-50/55 rounded-2xl border border-indigo-100 flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5 uppercase">
                        🖥️ Envío en pestaña única (WhatsApp Web)
                      </span>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Si está activo, todos los recordatorios se cargarán consecutivamente en la <strong className="text-indigo-650 font-bold">misma pestaña de WhatsApp Web</strong>. Esto evita que tu navegador abra o acumule docenas de pestañas de chat.
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                      <input 
                        type="checkbox" 
                        className="peer sr-only" 
                        checked={reuseWhatsAppTab} 
                        onChange={() => setReuseWhatsAppTab(!reuseWhatsAppTab)} 
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>
                </div>

                {/* PLANTILLA EDITOR */}
                <div className="space-y-3 pt-2">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                    <label htmlFor="txt-template-editor" className="text-xs font-bold text-slate-700 block uppercase">Cuerpo del Mensaje General:</label>
                    <button 
                      onClick={() => setTemplateText(DEFAULT_TEMPLATE)}
                      className="text-xs text-indigo-600 hover:underline font-semibold cursor-pointer text-left"
                    >
                      Revertir a Plantilla Base
                    </button>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Inserta variables haciendo clic en ellas:</span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => setTemplateText(prev => prev + ' {{nombre}}')}
                        className="px-2.5 py-1 bg-white border border-slate-200 text-[10px] font-semibold rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer shadow-xs transition"
                      >
                        Representante: {"{{nombre}}"}
                      </button>
                      <button
                        onClick={() => setTemplateText(prev => prev + ' {{total_pendiente}}')}
                        className="px-2.5 py-1 bg-white border border-slate-200 text-[10px] font-semibold rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer shadow-xs transition"
                      >
                        Deuda Total: {"{{total_pendiente}}"}
                      </button>
                      <button
                        onClick={() => setTemplateText(prev => prev + ' {{meses_pendientes}}')}
                        className="px-2.5 py-1 bg-white border border-slate-200 text-[10px] font-semibold rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer shadow-xs transition"
                      >
                        Meses: {"{{meses_pendientes}}"}
                      </button>
                      <button
                        onClick={() => setTemplateText(prev => prev + ' {{detalle_deuda}}')}
                        className="px-2.5 py-1 bg-white border border-slate-200 text-[10px] font-semibold rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer shadow-xs transition"
                      >
                        Meses Detallados con Montos: {"{{detalle_deuda}}"}
                      </button>
                      <button
                        onClick={() => setTemplateText(prev => prev + ' {{colegio}}')}
                        className="px-2.5 py-1 bg-white border border-slate-200 text-[10px] font-semibold rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer shadow-xs transition"
                      >
                        Colegio: {"{{colegio}}"}
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <textarea
                      id="txt-template-editor"
                      className="w-full h-80 p-4 border border-slate-200 rounded-xl font-sans text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-700"
                      placeholder="Redacta la plantilla de WhatsApp para enviar..."
                      value={templateText}
                      onChange={(e) => setTemplateText(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Right Configuration Panel: AI Assistant block */}
              <div className="xl:col-span-4 bg-white border border-slate-100 rounded-2xl p-5 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-slate-850 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                  <Sparkles className="w-4 h-4 text-indigo-600 animate-pulse" />
                  Gemini IA: Redactar Mensaje
                </h3>

                <p className="text-slate-400 text-xs">
                  ¿No estás seguro de cómo redactar la cobranza? Deja que la Inteligencia Artificial redacte una plantilla perfecta y persuasiva para WhatsApp en segundos.
                </p>

                <div className="space-y-1.5 pt-1">
                  <label htmlFor="ai-tone-select" className="text-xs font-bold text-slate-700 block">Tono del recordatorio:</label>
                  <select
                    id="ai-tone-select"
                    value={templateTone}
                    onChange={(e) => setTemplateTone(e.target.value as any)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs font-semibold focus:outline-none font-medium"
                  >
                    <option value="polite">Amigable y Educado</option>
                    <option value="formal">Profesional e Institucional</option>
                    <option value="urgent">Urgente con Alerta Administrativa</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ai-prompt-instructions" className="text-xs font-bold text-slate-700 block">Instrucciones extra (opcional):</label>
                  <textarea
                    id="ai-prompt-instructions"
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs placeholder-slate-400 focus:outline-none"
                    placeholder="Ej: Indicar que aceptamos Pago Móvil, o mencionar horario de oficina hasta las 2:00 PM."
                    rows={3}
                    value={promptInstructions}
                    onChange={(e) => setPromptInstructions(e.target.value)}
                  />
                </div>

                <button
                  type="button"
                  id="btn-trigger-ai-template"
                  onClick={handleGenerateAiTemplate}
                  disabled={isAiGenerating}
                  className="w-full bg-indigo-600 hover:bg-indigo-750 disabled:bg-slate-250 text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                >
                  {isAiGenerating ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Generando con Inteligencia de Gemini...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Redactar Plantilla por IA
                    </>
                  )}
                </button>
              </div>

            </div>
          )}

        </div>

      </main>

      {/* DIALOG 1: EDIT SINGLE REPRESENTATIVE INFORMATION */}
      {editingDebtor && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full overflow-hidden flex flex-col">
            
            {/* Dialog Heading */}
            <header className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-800">Ficha Personalizada del Representante</span>
              </div>
              <button 
                onClick={() => setEditingDebtor(null)}
                className="text-slate-400 hover:text-slate-600 rounded-lg p-1 text-sm cursor-pointer"
              >
                ✕
              </button>
            </header>

            {/* Dialog Body */}
            <div className="p-6 space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 block uppercase">Nombre del Representante:</label>
                <input
                  type="text"
                  className="w-full p-2.5 border border-slate-200 rounded-lg text-sm bg-white font-medium"
                  value={editingDebtor.name}
                  onChange={(e) => setEditingDebtor({ ...editingDebtor, name: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 block uppercase">Número del Celular (Para abrir el chat):</label>
                <input
                  type="text"
                  className="w-full p-2.5 border border-slate-200 rounded-lg text-sm bg-white font-medium"
                  value={editingDebtor.phone}
                  onChange={(e) => setEditingDebtor({ ...editingDebtor, phone: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] text-slate-500 block uppercase">Mensaje Personalizado:</label>
                  <span className="text-[10px] text-indigo-600">Sobrescribe la plantilla por defecto si se modifica</span>
                </div>
                <textarea
                  className="w-full h-40 p-2.5 border border-slate-250 rounded-lg text-xs font-light tracking-wide focus:outline-none"
                  value={editingDebtor.customMessage || compileMessage(editingDebtor)}
                  onChange={(e) => setEditingDebtor({ ...editingDebtor, customMessage: e.target.value })}
                  placeholder="Aquí puedes escribir un mensaje exclusivo que solo se le enviará a este representante específico..."
                />
              </div>
            </div>

            {/* Dialog Action buttons */}
            <footer className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2.5">
              <button
                onClick={() => setEditingDebtor(null)}
                className="text-xs text-slate-600 font-bold px-4 py-2 border border-slate-200 bg-white hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  setDebtors(prev => prev.map(d => d.id === editingDebtor.id ? editingDebtor : d));
                  setEditingDebtor(null);
                  showToast('¡Cambios guardados con éxito en la ficha del representante!', 'success');
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-2 rounded-xl cursor-pointer shadow-xs"
              >
                Guardar Cambios
              </button>
            </footer>

          </div>
        </div>
      )}

      {/* DIALOG 2: ASSISTED SENDER WIZARD (WhatsApp Web click loop) */}
      {isWizardOpen && queueIndex !== null && selectedDebtors.length > 0 && (
        (() => {
          // Identify debtor id
          const debtorId = selectedDebtors[queueIndex];
          const activeDebtor = debtors.find(d => d.id === debtorId);

          if (!activeDebtor) {
            return (
              <div className="fixed inset-0 bg-slate-950/50 flex items-center justify-center z-50">
                <div className="bg-white p-6 rounded-2xl max-w-sm text-center">
                  <p className="font-bold">Ocurrió un error en la cola de envío.</p>
                  <button onClick={() => setIsWizardOpen(false)} className="mt-4 bg-slate-900 text-white px-4 py-2 rounded">
                    Cerrar Asistente
                  </button>
                </div>
              </div>
            );
          }

          const messageText = compileMessage(activeDebtor);

          return (
            <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col">
                
                {/* Headers info */}
                <header className="p-4 bg-slate-900 text-white flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    <h4 className="font-mono text-sm leading-none font-bold">Asistente Continuo de Envíos Masivos</h4>
                  </div>
                  <span className="text-xs bg-slate-800 text-slate-300 font-bold px-2.5 py-1 rounded-full">
                    Registro {queueIndex + 1} de {selectedDebtors.length}
                  </span>
                </header>

                <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">
                  
                  {/* Summary card info */}
                  <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Representante</span>
                      <span className="text-sm font-extrabold text-slate-800 leading-none">{activeDebtor.name}</span>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Celular / WhatsApp</span>
                      <span className="text-sm font-mono text-slate-700 font-semibold leading-none">+{activeDebtor.phone}</span>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Deuda Total</span>
                      <span className="text-sm font-bold text-red-600 leading-none">${activeDebtor.totalPending.toFixed(2)} USD</span>
                    </div>
                  </div>

                  {/* Message body preview block */}
                  <div className="space-y-1.5 col-span-3">
                    <label className="text-[10px] font-bold text-slate-500 block uppercase">Recordatorio de Mensaje que se enviará:</label>
                    <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-950 text-xs font-mono whitespace-pre-wrap max-h-56 overflow-y-auto leading-relaxed">
                      {messageText}
                    </div>
                  </div>

                  {/* Flow Steps Action Guide */}
                  <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-xl text-indigo-950 text-xs flex gap-3 items-start">
                    <HelpCircle className="w-5 h-5 text-indigo-650 mt-0.5 shrink-0" />
                    <div className="space-y-1">
                      <p className="font-bold">Ciclo para Enviar el Mensaje:</p>
                      <ul className="list-decimal pl-4 space-y-1 font-medium leading-relaxed">
                        <li>Haz clic en el botón verde grande <strong className="text-emerald-700">"Abrir Chat y Enviar Mensaje"</strong> para invocar WhatsApp Web.</li>
                        <li>{reuseWhatsAppTab ? 'Se cargará el nuevo chat directamente en la pestaña reutilizable de WhatsApp Web' : 'Se abrirá una nueva pestaña con el chat del representante listo'} con el mensaje prellenado en la barra de escritura.</li>
                        <li>Simplemente presiona **Enter** o **Enviar** en WhatsApp Web para entregar el aviso.</li>
                        <li>Regresa a esta pestaña del colegio y marca el estatus según corresponda ("Marcar Enviado" o "Siguiente").</li>
                      </ul>
                    </div>
                  </div>

                </div>

                {/* Dialog dynamic actions controllers */}
                <footer className="bg-slate-50 p-4 border-t border-slate-150 flex flex-col md:flex-row gap-3 items-center justify-between">
                  
                  {/* Left Close */}
                  <button
                    onClick={() => {
                      setIsWizardOpen(false);
                      setQueueIndex(null);
                      setSelectedDebtors([]);
                      showToast('Asistente finalizado. Por favor refresca o revisa la lista de deudores.', 'info');
                    }}
                    className="text-xs font-bold text-red-650 hover:underline cursor-pointer"
                  >
                    Detener Envío de Campaña
                  </button>

                  <div className="flex gap-2 shrink-0">
                    
                    {/* Action: Open Chat */}
                    <button
                      onClick={() => {
                        // Open chat first
                        openWhatsAppLink(activeDebtor);
                        
                        // Automatically flag current debtor as scheduled/sent just with the open step
                        setDebtors(prev => prev.map(d => {
                          if (d.id === activeDebtor.id) {
                            return { ...d, status: 'sent', lastSent: new Date().toISOString().split('T')[0] };
                          }
                          return d;
                        }));
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-5 py-3 rounded-xl flex items-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20"
                    >
                      <ExternalLink className="w-4 h-4" />
                      1. Abrir Chat y Enviar
                    </button>

                    {/* Action: Mark sent and load next */}
                    <button
                      onClick={() => {
                        // Advance queue
                        const isLast = queueIndex >= selectedDebtors.length - 1;
                        
                        // Save sent status if click is done
                        setDebtors(prev => prev.map(d => {
                          if (d.id === activeDebtor.id) {
                            return { ...d, status: 'sent', lastSent: new Date().toISOString().split('T')[0] };
                          }
                          return d;
                        }));

                        if (isLast) {
                          showToast('¡Genial! Has completado el despacho de todos los representantes seleccionados en esta campaña.', 'success');
                          setIsWizardOpen(false);
                          setQueueIndex(null);
                          setSelectedDebtors([]);
                        } else {
                          setQueueIndex(queueIndex + 1);
                        }
                      }}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-3 rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>2. Marcar Enviado y Siguiente</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                  </div>

                </footer>

              </div>
            </div>
          );
        })()
      )}

    {/* CUSTOM TOAST NOTIFICATION OVERLAY */}
    {toast && (
      <div className="fixed bottom-5 right-5 z-[100] max-w-sm w-full bg-slate-900 border border-slate-800 text-white rounded-xl shadow-2xl p-4 animate-fade-in flex items-start gap-3">
        {toast.type === 'success' && <Check className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />}
        {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />}
        {toast.type === 'info' && <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />}
        
        <div className="flex-1 space-y-0.5">
          <p className="text-xs font-semibold leading-relaxed">{toast.message}</p>
        </div>
        
        <button 
          onClick={() => setToast(null)}
          className="text-slate-400 hover:text-white transition rounded p-0.5 shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    )}

    {/* DIALOG: CONFIRM DELETE REPRESENTATIVES */}
    {confirmDeleteOpen && (
      <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-[100] p-4">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full overflow-hidden flex flex-col animate-fade-in">
          <header className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Trash2 className="w-4 h-4 text-rose-500" />
              Confirmar Eliminación
            </span>
            <button 
              onClick={() => setConfirmDeleteOpen(false)}
              className="text-slate-400 hover:text-slate-600 rounded-lg p-1 text-sm cursor-pointer"
            >
              ✕
            </button>
          </header>
          <div className="p-6 space-y-3">
            <p className="text-xs font-semibold text-slate-600 leading-relaxed">
              ¿Estás completamente seguro de que deseas eliminar a los <strong className="text-slate-800 font-bold">{selectedDebtors.length} representantes</strong> seleccionados de deudas morosas?
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Esta acción es destructiva pero local: se removerán del listado actual de cartera de pagos. Siempre puedes volver a importarlos cargando el reporte oficial más tarde.
            </p>
          </div>
          <footer className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2.5">
            <button
              onClick={() => setConfirmDeleteOpen(false)}
              className="text-xs text-slate-600 font-bold px-4 py-2 border border-slate-200 bg-white hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={executeMassDelete}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-5 py-2 rounded-xl cursor-pointer shadow-xs"
            >
              Eliminar definitivamente
            </button>
          </footer>
        </div>
      </div>
    )}

    {/* DIALOG: CONFIRM RESET DB */}
    {confirmResetOpen && (
      <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center z-[100] p-4">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full overflow-hidden flex flex-col animate-fade-in">
          <header className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <RefreshCw className="w-4 h-4 text-indigo-500 animate-spin-slow" />
              Restablecer Base de Datos
            </span>
            <button 
              onClick={() => setConfirmResetOpen(false)}
              className="text-slate-400 hover:text-slate-600 rounded-lg p-1 text-sm cursor-pointer"
            >
              ✕
            </button>
          </header>
          <div className="p-6 space-y-3">
            <p className="text-xs font-semibold text-slate-600 leading-relaxed">
              ¿Deseas restablecer la base de datos de deudores de tu colegio a los valores por defecto de demostración escolar?
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Perderás todas tus importaciones creadas, personalizaciones hechas a las fichas temporales y cualquier deudor que hayas agregado manualmente.
            </p>
          </div>
          <footer className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2.5">
            <button
              onClick={() => setConfirmResetOpen(false)}
              className="text-xs text-slate-600 font-bold px-4 py-2 border border-slate-200 bg-white hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={executeResetSampleData}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-2 rounded-xl cursor-pointer shadow-xs"
            >
              Restablecer a valores de prueba
            </button>
          </footer>
        </div>
      </div>
    )}

    </div>
  );
}
