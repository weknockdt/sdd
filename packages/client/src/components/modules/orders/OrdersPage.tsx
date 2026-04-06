import { useState } from 'react';
import { Search, Plus, RefreshCw, Eye } from 'lucide-react';
import { useRpc } from '../../../hooks/use-rpc';
import { formatCurrency, formatDateTime } from '../../../lib/utils';

const SEARCH_FIELDS = [
  { value: 'status', label: 'By Status' },
  { value: 'address', label: 'By Address' },
  { value: 'driver', label: 'By Driver' },
  { value: 'establishment', label: 'By Establishment' },
  { value: 'phone', label: 'By Phone' },
  { value: 'ticket', label: 'By Ticket' },
  { value: 'customer', label: 'By Customer' },
  { value: 'id', label: 'By ID' },
];

const STATUS_LABELS: Record<number, { label: string; color: string }> = {
  400: { label: 'Processing', color: 'bg-yellow-100 text-yellow-800' },
  500: { label: 'Reviewed', color: 'bg-blue-100 text-blue-800' },
  600: { label: 'Invoiced', color: 'bg-green-100 text-green-800' },
};

export function OrdersPage() {
  const [searchBy, setSearchBy] = useState('status');
  const [searchValue, setSearchValue] = useState('');
  const [page, setPage] = useState(1);
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

  const { data, loading, execute } = useRpc<any>('orders.search', {
    page, pageSize: 50, date,
    ...(searchValue ? { searchBy, searchValue } : {}),
  });

  const orders = data?.data || [];
  const totalPages = data?.totalPages || 1;

  const handleSearch = () => {
    execute({ page: 1, pageSize: 50, date, searchBy, searchValue });
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Orders</h1>
        <button className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-brand-700">
          <Plus className="w-4 h-4" /> New Order
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-xl border p-4">
        <div className="flex items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="border rounded px-3 py-1.5 text-sm"
          />
          <select
            value={searchBy}
            onChange={(e) => setSearchBy(e.target.value)}
            className="border rounded px-3 py-1.5 text-sm"
          >
            {SEARCH_FIELDS.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Search..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="flex-1 border rounded px-3 py-1.5 text-sm"
          />
          <button onClick={handleSearch} className="p-2 hover:bg-gray-100 rounded">
            <Search className="w-4 h-4" />
          </button>
          <button onClick={() => execute({ page, pageSize: 50, date })} className="p-2 hover:bg-gray-100 rounded">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {['Establishment', 'Phone', 'Status', 'Address', 'Driver', 'Ticket', 'Customer', 'Business Kind', 'Created'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-gray-600 whitespace-nowrap">{h}</th>
                  ))}
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((order: any) => {
                  const status = STATUS_LABELS[order.statusCode] ||
                    { label: order.statusCode > 1000 ? 'Canceled' : `${order.statusCode}`, color: 'bg-red-100 text-red-800' };
                  return (
                    <tr key={order.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 font-medium max-w-[200px] truncate">{order.establishment?.name}</td>
                      <td className="px-3 py-2">{order.destinationPhone}</td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-3 py-2 max-w-[250px] truncate">{order.destinationAddress}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {order.driver ? `${order.driver.person.firstName} ${order.driver.person.lastName}` : '-'}
                      </td>
                      <td className="px-3 py-2">{order.ticket}</td>
                      <td className="px-3 py-2">{order.customerName}</td>
                      <td className="px-3 py-2">{order.businessKind?.name}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{formatDateTime(order.createdAt)}</td>
                      <td className="px-3 py-2">
                        <button className="p-1 hover:bg-gray-100 rounded">
                          <Eye className="w-4 h-4 text-gray-500" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-gray-500">No orders found</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50">
          <span className="text-sm text-gray-500">
            Page {page} of {totalPages} ({data?.total || 0} orders)
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => { setPage(p => p - 1); execute({ page: page - 1, pageSize: 50, date }); }}
              className="px-3 py-1 border rounded text-sm disabled:opacity-50"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => { setPage(p => p + 1); execute({ page: page + 1, pageSize: 50, date }); }}
              className="px-3 py-1 border rounded text-sm disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
