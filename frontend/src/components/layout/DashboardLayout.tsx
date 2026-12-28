import { createContext, ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CheckCheck,
  ChevronLeft,
  ClipboardCheck,
  Clock,
  FileText,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { getDashboardPathForRole, RoleName } from '../../types';
import { api } from '../../services/api';
import { CampusAssistantWidget } from '../ai/CampusAssistantWidget';
import { io } from 'socket.io-client';
import { useToastStore } from '../ui/Toast';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  roles: RoleName[];
  section?: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR', 'SECURITY', 'STUDENT', 'PARENT'],
  },
  {
    label: 'Academic Setup',
    to: '/academics',
    icon: Building2,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN'],
  },
  {
    label: 'All Users',
    to: '/users-roles',
    icon: ShieldCheck,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN'],
    section: 'User Management',
  },
  {
    label: 'Student Management',
    to: '/students',
    icon: GraduationCap,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'],
    section: 'User Management',
  },
  {
    label: 'Faculty Management',
    to: '/faculty',
    icon: Users,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'],
    section: 'User Management',
  },
  {
    label: 'Security Management',
    to: '/security',
    icon: ShieldAlert,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN'],
    section: 'User Management',
  },
  {
    label: 'Parent Management',
    to: '/parents',
    icon: Users,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'],
    section: 'User Management',
  },
  {
    label: 'Timetable',
    to: '/timetable',
    icon: Calendar,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR', 'STUDENT'],
  },
  {
    label: 'Attendance',
    to: '/attendance',
    icon: ClipboardCheck,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR', 'STUDENT', 'PARENT'],
  },
  {
    label: 'Gate & Late Entry',
    to: '/late-entries',
    icon: Clock,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR', 'SECURITY', 'STUDENT', 'PARENT'],
  },
  {
    label: 'Leave Management',
    to: '/leaves',
    icon: FileText,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR', 'STUDENT', 'PARENT'],
  },
  {
    label: 'Gate Passes',
    to: '/gate-passes',
    icon: ShieldCheck,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR', 'SECURITY', 'STUDENT'],
  },
  {
    label: 'Counselling',
    to: '/counselling',
    icon: HeartHandshake,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'],
  },
  {
    label: 'AI Analytics',
    to: '/ai-insights',
    icon: Sparkles,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR', 'STUDENT'],
  },
  {
    label: 'Messages & Alerts',
    to: '/communication',
    icon: MessageSquare,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR', 'STUDENT', 'PARENT'],
  },
  {
    label: 'Reports',
    to: '/reports',
    icon: BarChart3,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'],
  },
  {
    label: 'Settings',
    to: '/settings',
    icon: Settings,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN'],
  },
  {
    label: 'Audit & Enquiries',
    to: '/audit-logs',
    icon: ShieldAlert,
    roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN'],
  },
];

const InsideDashboardShellContext = createContext(false);
let savedSidebarScrollTop = 0;

export function DashboardShell() {
  return (
    <DashboardLayout>
      <InsideDashboardShellContext.Provider value={true}>
        <Outlet />
      </InsideDashboardShellContext.Provider>
    </DashboardLayout>
  );
}

export function DashboardLayout({ children }: { children?: ReactNode }) {
  const insideShell = useContext(InsideDashboardShellContext);
  if (insideShell) {
    return <>{children}</>;
  }
  return <DashboardLayoutInner>{children}</DashboardLayoutInner>;
}

function DashboardLayoutInner({ children }: { children?: ReactNode }) {
  const { user, accessToken, logout } = useAuthStore();
  const { darkMode, toggleDarkMode } = useThemeStore();
  const addToast = useToastStore((s) => s.addToast);
  const location = useLocation();
  const navigate = useNavigate();

  const navRef = useRef<HTMLElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<
    { _id: string; title: string; message: string; isRead: boolean; createdAt: string }[]
  >([]);
  const [globalSearch, setGlobalSearch] = useState('');

  useLayoutEffect(() => {
    if (navRef.current) {
      navRef.current.scrollTop = savedSidebarScrollTop;
    }
  }, [location.pathname]);

  useEffect(() => {
    let mounted = true;
    api
      .get('/notifications?limit=5')
      .then((res) => {
        if (!mounted) return;
        setNotifications(res.data?.data?.items || []);
        setUnreadCount(res.data?.data?.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!accessToken) return;
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const socket = io(socketUrl, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
    });
    socket.on('notification:new', (notif: { _id: string; title: string; message: string; isRead: boolean; createdAt: string }) => {
      setUnreadCount((c) => c + 1);
      setNotifications((prev) => [notif, ...prev.slice(0, 4)]);
      addToast('info', notif.title);
    });
    return () => {
      socket.disconnect();
    };
  }, [accessToken, addToast]);

  const userRoles = new Set<RoleName>(
    user ? [user.role, ...(user.additionalRoles || [])] : []
  );
  const allowedNav = NAV_ITEMS.filter((item) =>
    item.roles.some((r) => userRoles.has(r))
  );

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    logout();
    navigate('/login');
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    if (userRoles.has('STUDENT') || userRoles.has('PARENT')) {
      navigate('/attendance');
    } else if (userRoles.has('SECURITY')) {
      navigate(`/late-entries?search=${encodeURIComponent(globalSearch.trim())}`);
    } else {
      navigate(`/students?search=${encodeURIComponent(globalSearch.trim())}`);
    }
  };

  const renderSidebarContent = (isDesktop = false) => (
    <div className="flex flex-col h-full bg-[#0F172A] text-slate-200">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800 shrink-0">
        <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#2563EB] to-[#06B6D4] flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="truncate">
              <p className="text-sm font-bold text-white leading-none">CampusSync AI</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Smart Campus ERP</p>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <ChevronLeft className={`w-4 h-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </div>

      <nav
        ref={isDesktop ? navRef : undefined}
        onScroll={
          isDesktop
            ? (e) => {
                savedSidebarScrollTop = e.currentTarget.scrollTop;
              }
            : undefined
        }
        aria-label={isDesktop ? 'Sidebar navigation' : 'Mobile sidebar navigation'}
        className="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-hide"
      >
        {allowedNav.map((item, idx) => {
          const Icon = item.icon;
          const resolvedTo = item.to === '/dashboard' ? getDashboardPathForRole(user?.role) : item.to;
          const active =
            item.to === '/dashboard'
              ? location.pathname === resolvedTo || location.pathname === '/dashboard'
              : location.pathname === item.to || location.pathname.startsWith(item.to);
          const prevSection = idx > 0 ? allowedNav[idx - 1].section : undefined;
          const showSectionHeader = !collapsed && item.section && item.section !== prevSection;
          return (
            <div key={item.to}>
              {showSectionHeader && (
                <p className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {item.section}
                </p>
              )}
              <Link
                to={resolvedTo}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 shrink-0">
        {!collapsed && (
          <div className="px-3 py-2 rounded-lg bg-slate-800/60 mb-2">
            <p className="text-xs font-semibold text-white truncate">{user?.fullName}</p>
            <p className="text-[11px] text-[#06B6D4] font-medium truncate">
              {user?.role.replace(/_/g, ' ')}
            </p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-red-500/10 hover:text-red-400 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        } sticky top-0 h-screen z-30`}
      >
        {renderSidebarContent(true)}
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{renderSidebarContent(false)}</div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setMobileOpen(false)}>
            <button className="p-3 m-3 rounded-full bg-white text-slate-900">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-[#E2E8F0] dark:border-slate-800 px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <form onSubmit={handleSearchSubmit} className="hidden sm:block relative max-w-md w-full">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search students, register no..."
                className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </form>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleDarkMode}
              title="Toggle theme"
              className="p-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
                    <span className="text-sm font-semibold">Notifications</span>
                    <button
                      onClick={markAllRead}
                      className="text-xs text-[#2563EB] flex items-center gap-1 hover:underline"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-center text-[#64748B]">No notifications</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          className={`p-3 text-xs ${
                            !n.isRead ? 'bg-blue-50/50 dark:bg-blue-950/30' : ''
                          }`}
                        >
                          <p className="font-semibold text-[#0F172A] dark:text-white">{n.title}</p>
                          <p className="text-[#64748B] mt-0.5 line-clamp-2">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <Link
                    to="/communication"
                    onClick={() => setNotifOpen(false)}
                    className="block py-2.5 text-center text-xs font-medium text-[#2563EB] border-t border-[#E2E8F0] dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    View all notifications
                  </Link>
                </div>
              )}
            </div>

            <Link
              to="/profile"
              className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <div className="w-6 h-6 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
              <span className="text-xs font-medium max-w-[110px] truncate">{user?.fullName}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-5 lg:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      <CampusAssistantWidget />
    </div>
  );
}
