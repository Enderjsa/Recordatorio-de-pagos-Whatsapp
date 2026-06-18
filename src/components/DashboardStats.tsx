import React from 'react';
import { Debtor, DebtStatus } from '../types';
import { Wallet, Users, Clock, CheckCircle2, AlertTriangle, CalendarRange } from 'lucide-react';

interface DashboardStatsProps {
  debtors: Debtor[];
}

export default function DashboardStats({ debtors }: DashboardStatsProps) {
  // Calculations
  const totalDebtors = debtors.length;
  const totalDebt = debtors.reduce((sum, d) => sum + d.totalPending, 0);
  
  const statusCounts = debtors.reduce(
    (acc, d) => {
      acc[d.status] = (acc[d.status] || 0) + 1;
      return acc;
    },
    { pending: 0, scheduled: 0, sent: 0, failed: 0 } as Record<DebtStatus, number>
  );

  // Month-wise aggregated debt
  const monthAggregation: Record<string, number> = {};
  debtors.forEach(debtor => {
    debtor.monthlyDetails.forEach(detail => {
      const month = detail.month.trim();
      const capitalizedMonth = month.charAt(0).toUpperCase() + month.slice(1).toLowerCase();
      monthAggregation[capitalizedMonth] = (monthAggregation[capitalizedMonth] || 0) + detail.amount;
    });
  });

  const sortedMonths = Object.entries(monthAggregation).sort((a, b) => {
    const monthsOrder = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return monthsOrder.indexOf(a[0]) - monthsOrder.indexOf(b[0]);
  });

  const maxMonthValue = sortedMonths.length > 0 ? Math.max(...sortedMonths.map(m => m[1])) : 1;

  return (
    <div className="space-y-6">
      {/* Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Debt */}
        <div id="stat-total-debt" className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition hover:shadow-md">
          <div className="p-3 bg-red-50 text-red-600 rounded-xl">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Pendiente</p>
            <p className="text-2xl font-bold text-slate-800">
              ${totalDebt.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">Cartera de mensualidades vencidas</p>
          </div>
        </div>

        {/* Total Debtors */}
        <div id="stat-total-debtors" className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition hover:shadow-md">
          <div className="p-3 bg-violet-50 text-violet-600 rounded-xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Representantes en Mora</p>
            <p className="text-2xl font-bold text-slate-800">{totalDebtors}</p>
            <p className="text-xs text-slate-400 mt-0.5">Sujetos a envío de recordatorios</p>
          </div>
        </div>

        {/* Scheduled / Queued Messages */}
        <div id="stat-scheduled" className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition hover:shadow-md">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Mensajes Programados</p>
            <p className="text-2xl font-bold text-slate-800">{statusCounts.scheduled}</p>
            <p className="text-xs text-slate-400 mt-0.5">Pendientes por despachar en lote</p>
          </div>
        </div>

        {/* Reminders Dispatched */}
        <div id="stat-dispatched" className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition hover:shadow-md">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Recordatorios Enviados</p>
            <p className="text-2xl font-bold text-slate-800">{statusCounts.sent}</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Éxito: {totalDebtors > 0 ? Math.round((statusCounts.sent / totalDebtors) * 100) : 0}% de cobertura
            </p>
          </div>
        </div>
      </div>

      {/* Grid: Unpaid Months and Progress list */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Unpaid Months Chart */}
        <div id="panel-months-chart" className="col-span-1 lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-5 h-5 text-indigo-500" />
              <h3 className="text-base font-semibold text-slate-900">Monto Adeudado por Mes</h3>
            </div>
            <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">Histórico</span>
          </div>

          {sortedMonths.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400 h-48 border border-dashed border-slate-100 rounded-xl">
              <p className="text-sm">No hay datos de deudas mensuales disponibles.</p>
              <p className="text-xs mt-1">Sube un reporte válido para ver la distribución temporal.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {sortedMonths.map(([month, amount]) => {
                const percentage = (amount / maxMonthValue) * 100;
                return (
                  <div key={month} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-700">{month}</span>
                      <span className="font-bold text-indigo-600">${amount.toLocaleString('es-ES', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="h-3 w-full bg-slate-50 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* State Indicators & Instructions Card */}
        <div id="panel-instructions" className="bg-slate-900 text-slate-100 p-6 rounded-2xl flex flex-col justify-between">
          <div className="space-y-4">
            <span className="text-xs bg-slate-800 text-teal-400 font-mono px-2.5 py-1 rounded-md tracking-wider">CÓMO FUNCIONA</span>
            <h3 className="text-xl font-bold text-white tracking-tight">Guía de Envío Rápido</h3>
            <p className="text-slate-300 text-sm leading-relaxed">
              Sigue estos tres simples pasos para despachar tus recordatorios de mora de forma gratuita y sin APIs costosas:
            </p>
            
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <span className="flex items-center justify-center bg-slate-800 text-teal-400 font-mono text-xs w-5.5 h-5.5 rounded-full mt-0.5 shrink-0">1</span>
                <span><strong>Carga el Reporte:</strong> Copia el texto desordenado de tu sistema y la IA lo organizará por ti en segundos.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex items-center justify-center bg-slate-800 text-teal-400 font-mono text-xs w-5.5 h-5.5 rounded-full mt-0.5 shrink-0">2</span>
                <span><strong>Ajusta la Plantilla:</strong> Personaliza los marcadores interactivos o pídele a Gemini redactar la notificación ideal.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex items-center justify-center bg-slate-800 text-teal-400 font-mono text-xs w-5.5 h-5.5 rounded-full mt-0.5 shrink-0">3</span>
                <span><strong>Despacha en Cola:</strong> Ejecuta el enviador asistido secuencial que abrirá los chats correspondientes con un clic.</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>Soporte de Mensajes</span>
            <span className="flex items-center gap-1 text-teal-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse"></span>
              WhatsApp Web Listo
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
