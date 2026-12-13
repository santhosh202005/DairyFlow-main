import { useEffect, useRef, useState } from 'react';
import { User, Info, LogOut, MapPin, Phone, Settings as SettingsIcon, Shield, BookOpen, Megaphone, ShieldCheck, ArrowRight, Loader2 } from 'lucide-react';

import { motion } from 'motion/react';
import About from './About';

import { getStoredLanguage, setStoredLanguage } from '../auth';
import { useTranslation } from '../i18n';

interface SettingsProps {
  authData: {
    role: string | null;
    customerId?: string;
    customerName?: string;
    customerCode?: string;
    defaultRate?: number;
    customerPhone?: string;
    customerAddress?: string;
    customerGender?: 'male' | 'female';
    vendorId?: string;
    vendorName?: string;
    vendorPhone?: string;
    vendorAddress?: string;
    workerId?: string;
    workerName?: string;
    workerPhone?: string;
    profilePicture?: string;
  };
  onLogout: () => void;
  onNavigateTo: (view: 'manual' | 'cattle' | 'announcements') => void;
  onProfileUpdate?: (profilePicture: string) => void;
}

type TabType = 'profile' | 'about' | 'logout';


export default function Settings({ authData, onLogout, onNavigateTo, onProfileUpdate }: SettingsProps) {
  const [activeTab, setActiveTab] = useState<TabType>('profile');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isTabLoading, setIsTabLoading] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const tabLoadingTimer = useRef<number | null>(null);
  const logoutTimer = useRef<number | null>(null);
  const [language, setLanguage] = useState<string>(() => getStoredLanguage() || 'en');
  const { t, setLang } = useTranslation();

  useEffect(() => () => {
    if (tabLoadingTimer.current !== null) {
      window.clearTimeout(tabLoadingTimer.current);
    }
    if (logoutTimer.current !== null) {
      window.clearTimeout(logoutTimer.current);
    }
  }, []);

  const handleSignOut = () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    logoutTimer.current = window.setTimeout(() => {
      logoutTimer.current = null;
      onLogout();
    }, 350);
  };

  const tabs = [
    { id: 'profile' as TabType, label: t('profileInfo'), icon: User },
    ...(authData.role !== 'admin' ? [
      { id: 'about' as TabType, label: t('about'), icon: Info },
    ] : []),
    { id: 'logout' as TabType, label: t('signOut'), icon: LogOut, className: 'text-rose-500 hover:bg-rose-50' },
  ];

  const settingsLinks = authData.role === 'vendor'
    ? [
        { view: 'manual' as const, label: t('manualPageTitle'), icon: BookOpen },
        { view: 'cattle' as const, label: t('cattleRecords'), icon: ShieldCheck },
        { view: 'announcements' as const, label: t('announcementsPageTitle'), icon: Megaphone },
      ]
    : authData.role === 'customer'
      ? [
          { view: 'manual' as const, label: t('manualPageTitle'), icon: BookOpen },
          { view: 'cattle' as const, label: t('cattleRecords'), icon: ShieldCheck },
        ]
      : [];

  return (
    <div className="relative flex flex-col lg:flex-row gap-8 items-start min-h-[600px]">
      {/* Settings Navigation Sidebar */}
      <aside className="w-full lg:w-80 bg-white border border-slate-100 rounded-3xl p-6 shadow-soft flex flex-col gap-2 shrink-0">
          <div className="px-4 py-3 mb-4 border-b border-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <SettingsIcon size={20} />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 leading-tight">{t('account')}</h3>
              <p className="text-xs text-slate-400 font-medium">{t('controlCenter')}</p>
            </div>
          </div>
        </div>

        <nav className="grid grid-cols-3 gap-1.5 pb-2 lg:flex lg:flex-col lg:pb-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                disabled={isSigningOut}
                onClick={() => {
                  if (tabLoadingTimer.current !== null) {
                    window.clearTimeout(tabLoadingTimer.current);
                  }
                  setIsTabLoading(true);
                  setActiveTab(tab.id);
                  setShowLogoutConfirm(tab.id === 'logout');
                  tabLoadingTimer.current = window.setTimeout(() => {
                    setIsTabLoading(false);
                    tabLoadingTimer.current = null;
                  }, 850);
                }}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl px-2 py-3 text-center text-xs font-bold transition-all sm:text-sm lg:min-h-0 lg:w-full lg:justify-start lg:gap-3 lg:px-4 lg:py-3.5 lg:text-left relative group cursor-pointer disabled:cursor-wait disabled:opacity-70 ${
                  tab.id === 'logout' && !isActive
                    ? 'text-rose-500 hover:bg-rose-50/60'
                    : isActive
                    ? tab.id === 'logout'
                      ? 'bg-rose-600 text-white shadow-lg shadow-rose-100'
                      : 'bg-emerald-600 text-white shadow-lg shadow-emerald-100'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <Icon size={18} className={isActive ? 'text-white' : 'group-hover:scale-110 transition-transform'} />
                <span>{tab.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="active-settings-tab"
                    className="absolute right-3 w-1.5 h-1.5 bg-white rounded-full hidden lg:block"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Settings Main Content Area */}
      <main className="flex-1 w-full bg-transparent">
        {settingsLinks.length > 0 && (
          <section className="mb-6 space-y-3">
            <div>
              <h2 className="text-lg font-display font-bold text-slate-900">{t('settingsQuickAccess')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('settingsQuickAccessSubtitle')}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {settingsLinks.map(({ view, label, icon: Icon }) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => onNavigateTo(view)}
                  className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-soft transition hover:border-emerald-200 hover:bg-emerald-50/40 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Icon size={19} />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-bold text-slate-800">{label}</span>
                  <ArrowRight size={16} className="shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          </section>
        )}
        <div className="min-h-full">
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Profile Card Header */}
              <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-soft relative overflow-hidden">
                <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-50 rounded-full blur-3xl -mr-32 -mt-32 opacity-40 pointer-events-none" />
                <div className="relative z-10 flex flex-col sm:flex-row gap-6 items-center">
                  <div className="relative group/avatar w-24 h-24 rounded-2xl bg-white border-2 border-slate-100 shadow-soft overflow-hidden p-1.5 shrink-0">
                    <img
                      src={authData.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${authData.role === 'admin' ? 'dairy' : authData.role === 'vendor' ? (authData.vendorName || 'vendor') : authData.role === 'worker' ? (authData.workerName || 'worker') : authData.customerId}&gender=${authData.customerGender || 'male'}`}
                      alt="User Avatar"
                      className="w-full h-full rounded-xl object-cover"
                      referrerPolicy="no-referrer"
                    />
                    {authData.role !== 'admin' && (
                      <label className="absolute inset-0 bg-black/40 opacity-0 group-hover/avatar:opacity-100 flex flex-col items-center justify-center text-white text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all">
                        <span>Edit</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;

                            try {
                              const base64String = await new Promise<string>((resolve, reject) => {
                                const reader = new FileReader();
                                reader.onload = () => resolve(reader.result as string);
                                reader.onerror = () => reject(reader.error);
                                reader.readAsDataURL(file);
                              });
                              const image = await new Promise<HTMLImageElement>((resolve, reject) => {
                                const image = new Image();
                                image.onload = () => resolve(image);
                                image.onerror = () => reject(new Error('Unable to read image'));
                                image.src = base64String;
                              });
                              const maxDimension = 1024;
                              const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
                              const canvas = document.createElement('canvas');
                              canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
                              canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
                              const context = canvas.getContext('2d');
                              if (!context) throw new Error('Unable to prepare image');
                              context.drawImage(image, 0, 0, canvas.width, canvas.height);
                              const optimizedPicture = canvas.toDataURL('image/jpeg', 0.85);

                              const response = await fetch('/api/profile/picture', {
                                method: 'PUT',
                                headers: {
                                  'Content-Type': 'application/json',
                                  'Authorization': `Bearer ${localStorage.getItem('dairy_auth_token')}`
                                },
                                body: JSON.stringify({ profilePicture: optimizedPicture }),
                              });
                              const result = await response.json().catch(() => null);
                              if (!response.ok || !result?.success) {
                                throw new Error(result?.message || 'Profile photo upload failed');
                              }
                              onProfileUpdate?.(optimizedPicture);
                            } catch (err) {
                              console.error("Error uploading profile photo:", err);
                            } finally {
                              e.currentTarget.value = '';
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                  <div className="text-center sm:text-left flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
                      <h2 className="text-3xl font-display font-bold text-slate-900 tracking-tight leading-none">
                        {authData.role === 'admin' ? t('administrator') : authData.role === 'vendor' ? authData.vendorName : authData.role === 'worker' ? authData.workerName : authData.customerName}
                      </h2>
                      <span className={`inline-block px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${
                        authData.role === 'admin' 
                          ? 'bg-purple-100 text-purple-700' 
                          : authData.role === 'vendor'
                          ? 'bg-blue-100 text-blue-700'
                          : authData.role === 'worker'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {authData.role === 'admin' ? t('ownerAdmin') : authData.role === 'vendor' ? 'Vendor' : authData.role === 'worker' ? 'Worker' : t('registeredFarmer')}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-400">
                      {authData.role === 'admin' ? t('systemManagementAuthority') : authData.role === 'vendor' ? 'Registered Vendor Account' : authData.role === 'worker' ? 'Worker Account' : `Farmer Identification Number: #F-${authData.customerId}`}
                    </p>
                  </div>

                </div>
              </div>

              {/* Account Details Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-soft space-y-6">
                  <h3 className="text-lg font-display font-bold text-slate-900 border-b border-slate-50 pb-3 flex items-center gap-2">
                    <User size={18} className="text-emerald-500" />
                    {t('personalInformationLabel')}
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('fullName')}</p>
                      <p className="text-sm font-bold text-slate-800">
                        {authData.role === 'admin' ? 'DairyFlow Admin' : authData.role === 'vendor' ? authData.vendorName : authData.role === 'worker' ? authData.workerName : authData.customerName}
                      </p>
                    </div>
                    {authData.role === 'customer' && (
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('farmerAccountId')}</p>
                        <p className="text-sm font-mono font-bold text-slate-800">F-{authData.customerId}</p>
                      </div>
                    )}
                    {authData.role === 'worker' && (
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Worker ID</p>
                        <p className="text-sm font-mono font-bold text-slate-800">W-{authData.workerId}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('contactPhone')}</p>
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                        <Phone size={14} className="text-slate-400" />
                        <span>{authData.role === 'vendor' ? authData.vendorPhone : authData.role === 'worker' ? authData.workerPhone : (authData.customerPhone || (authData.role === 'admin' ? '9042141951' : 'Not Provided'))}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-soft space-y-6">
                  <h3 className="text-lg font-display font-bold text-slate-900 border-b border-slate-50 pb-3 flex items-center gap-2">
                    <Shield size={18} className="text-emerald-500" />
                    {t('businessParameters')}
                  </h3>
                  <div className="space-y-4">
                    {authData.role !== 'admin' && (
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('assignedMilkPriceRate')}</p>
                        <p className="text-xl font-display font-bold text-emerald-600">₹{authData.defaultRate?.toFixed(2)} / {t('litre')}</p>
                        <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase">{t('standardQualityMultiplier')}</p>
                      </div>
                    )}
                    {authData.role !== 'worker' && (
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('registeredAddress')}</p>
                        <div className="flex items-start gap-2 text-sm font-bold text-slate-800">
                          <MapPin size={14} className="text-slate-400 mt-0.5 shrink-0" />
                          <span className="leading-relaxed">{authData.role === 'vendor' ? authData.vendorAddress : (authData.customerAddress || (authData.role === 'admin' ? 'Arcot' : t('noAddressProvided')))}</span>
                        </div>
                      </div>
                    )}

                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('appLanguage')}</p>
                      <div className="mt-1">
                        <select
                          value={language}
                          onChange={(e) => {
                            const v = e.target.value as 'en' | 'ta';
                            setLanguage(v);
                            setStoredLanguage(v);
                            setLang(v);
                          }}
                          className="input-base"
                        >
                          <option value="en">English</option>
                          <option value="ta">தமிழ் (Tamil)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* About Tab */}
          {activeTab === 'about' && authData.role !== 'admin' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl border border-slate-100 p-2 md:p-6 shadow-soft"
            >
              <About
                isVendor={authData.role === 'vendor'}
                vendorName={authData.vendorName}
                vendorPhone={authData.vendorPhone}
                vendorAddress={authData.vendorAddress}
              />
            </motion.div>
          )}

          {/* Contact Tab */}



          {/* Logout Tab (Confirmation dialog) */}
          {activeTab === 'logout' && showLogoutConfirm && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-3xl border border-slate-100 p-8 shadow-soft max-w-xl mx-auto text-center space-y-6"
            >
              <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                <LogOut size={28} />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-display font-bold text-slate-900">Are you sure you want to sign out?</h3>
                <p className="text-sm text-slate-400 font-medium">
                  {t('reAuthenticateMessage')}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-4">
                <button
                  onClick={() => {
                    setActiveTab('profile');
                    setShowLogoutConfirm(false);
                    setIsSigningOut(false);
                  }}
                  disabled={isSigningOut}
                  className="flex-1 py-3 px-6 rounded-xl border border-slate-100 hover:bg-slate-50 font-bold text-sm text-slate-600 transition-colors cursor-pointer"
                >
                  {t('cancelKeepActive')}
                </button>
                <button
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  aria-busy={isSigningOut}
                  className="flex flex-1 items-center justify-center gap-2 py-3 px-6 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm transition-colors shadow-lg shadow-rose-100 disabled:cursor-wait disabled:opacity-70"
                >
                  {isSigningOut && <Loader2 size={16} className="animate-spin" />}
                  {isSigningOut ? t('signingOut') : t('confirmSignOut')}
                </button>
              </div>
            </motion.div>
          )}
        </div>
      </main>
      {isTabLoading && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-white/85 px-4 backdrop-blur-sm md:absolute md:inset-0 md:z-30 md:rounded-3xl"
        >
          <div className="flex w-full max-w-64 flex-col items-center gap-3 rounded-2xl border border-slate-100 bg-white px-6 py-6 shadow-xl sm:px-8">
            <Loader2 size={30} className="animate-spin text-emerald-600" />
            <span className="text-sm font-semibold text-slate-700">{t('loading')}</span>
          </div>
        </div>
      )}
    </div>
  );
}
