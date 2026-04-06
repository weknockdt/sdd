import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, ShoppingCart, Users, Building2, MapPin,
  Receipt, CreditCard, Settings, Bot, FileText, Layers,
  UserCog, Tag, Sliders,
} from 'lucide-react';
import { useAuthStore } from '../../stores/auth-store';
import { cn } from '../../lib/utils';

const adminLinks = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/orders', icon: ShoppingCart, label: 'Orders' },
  { to: '/invoices', icon: Receipt, label: 'Invoices' },
  { to: '/payments', icon: CreditCard, label: 'Payments' },
  { to: '/adjustments', icon: Sliders, label: 'Adjustments' },
  { to: '/establishments', icon: Building2, label: 'Establishments' },
  { to: '/consortium', icon: Layers, label: 'Consortium' },
  { to: '/delivery-zones', icon: MapPin, label: 'Delivery Zones' },
  { to: '/business-kind', icon: Tag, label: 'Business Kind' },
  { to: '/users', icon: Users, label: 'Users' },
  { to: '/user-groups', icon: UserCog, label: 'User Groups' },
  { to: '/reports', icon: FileText, label: 'Reports' },
  { to: '/ai-assistant', icon: Bot, label: 'AI Assistant' },
  { to: '/management', icon: Settings, label: 'Management' },
];

const restaurantLinks = [
  { to: '/orders', icon: ShoppingCart, label: 'Orders' },
  { to: '/reports', icon: FileText, label: 'Reports' },
];

export function Sidebar() {
  const user = useAuthStore((s) => s.user);
  const links = user?.role === 'admin' ? adminLinks : restaurantLinks;

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-full">
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-brand-600 rounded flex items-center justify-center text-white font-bold text-sm">
            WK
          </div>
          <div>
            <h1 className="font-semibold text-sm">WeKnock Finances</h1>
            <p className="text-xs text-gray-500">v2.0</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-2">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
                isActive
                  ? 'bg-brand-50 text-brand-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              )
            }
          >
            <link.icon className="w-4 h-4" />
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-gray-200">
        <div className="text-xs text-gray-500">
          {user?.firstName} {user?.lastName}
        </div>
        <div className="text-xs text-gray-400 capitalize">{user?.role}</div>
      </div>
    </aside>
  );
}
