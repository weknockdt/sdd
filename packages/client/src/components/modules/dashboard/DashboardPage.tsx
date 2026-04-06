import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, Truck, DollarSign, Percent, MapPin, Bot } from 'lucide-react';
import { useRpc } from '../../../hooks/use-rpc';
import { formatCurrency } from '../../../lib/utils';

const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6'];

export function DashboardPage() {
  const [dateRange, setDateRange] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    return { fromDate: today, toDate: today };
  });

  const { data, loading, execute } = useRpc<any>('dashboard.admin', dateRange);

  const summary = data?.summary;
  const byEstablishment = data?.byEstablishment || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateRange.fromDate}
            onChange={(e) => setDateRange((r) => ({ ...r, fromDate: e.target.value }))}
            className="border rounded px-3 py-1.5 text-sm"
          />
          <span className="text-gray-400">to</span>
          <input
            type="date"
            value={dateRange.toDate}
            onChange={(e) => setDateRange((r) => ({ ...r, toDate: e.target.value }))}
            className="border rounded px-3 py-1.5 text-sm"
          />
          <button
            onClick={() => execute(dateRange)}
            className="bg-brand-600 text-white px-4 py-1.5 rounded text-sm hover:bg-brand-700"
          >
            Refresh
          </button>
        </div>
      </div>

      {loading && <div className="text-gray-500">Loading...</div>}

      {summary && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <KpiCard icon={Truck} label="Deliveries" value={summary.totalDeliveries} />
            <KpiCard icon={DollarSign} label="Total Tip" value={formatCurrency(summary.totalTip)} />
            <KpiCard icon={Percent} label="% With Tip" value={`${summary.percentOrdersWithTip}%`} />
            <KpiCard icon={DollarSign} label="Fee Establishment" value={formatCurrency(summary.totalFeeEstablishment)} />
            <KpiCard icon={DollarSign} label="Profit KK" value={formatCurrency(summary.profitKK)} color="green" />
            <KpiCard icon={MapPin} label="Total Miles" value={`${summary.totalMiles} mi`} />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border p-4">
              <h3 className="font-semibold mb-4">Deliveries by Establishment</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={byEstablishment.slice(0, 10)}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="establishment" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={80} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="deliveries" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white rounded-xl border p-4">
              <h3 className="font-semibold mb-4">Fee Distribution</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={byEstablishment.slice(0, 6).map((e: any) => ({ name: e.establishment, value: e.fee }))}
                    cx="50%" cy="50%" outerRadius={100}
                    dataKey="value" label={({ name }: any) => name}
                  >
                    {byEstablishment.slice(0, 6).map((_: any, i: number) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border overflow-hidden">
            <div className="px-4 py-3 border-b">
              <h3 className="font-semibold">By Establishment</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    {['Establishment', 'Deliveries', 'Amount', 'Fee', 'Fee Driver', 'Fee KK', 'Tip', 'Miles'].map((h) => (
                      <th key={h} className="px-4 py-2 text-left font-medium text-gray-600">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {byEstablishment.map((row: any, i: number) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-2 font-medium">{row.establishment}</td>
                      <td className="px-4 py-2">{row.deliveries}</td>
                      <td className="px-4 py-2">{formatCurrency(row.amount)}</td>
                      <td className="px-4 py-2">{formatCurrency(row.fee)}</td>
                      <td className="px-4 py-2">{formatCurrency(row.feeDriver)}</td>
                      <td className="px-4 py-2">{formatCurrency(row.feeKK)}</td>
                      <td className="px-4 py-2">{formatCurrency(row.tip)}</td>
                      <td className="px-4 py-2">{row.miles?.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, color = 'default' }: { icon: any; label: string; value: string | number; color?: string }) {
  return (
    <div className="bg-white rounded-xl border p-4">
      <div className="flex items-center gap-2 text-gray-500 mb-1">
        <Icon className="w-4 h-4" />
        <span className="text-xs">{label}</span>
      </div>
      <div className={`text-xl font-bold ${color === 'green' ? 'text-green-600' : 'text-gray-900'}`}>
        {value}
      </div>
    </div>
  );
}
