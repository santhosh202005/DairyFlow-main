import React, { useState } from 'react';
import { Info, ShieldCheck, Zap, Heart, X, Mail, UserRound, Phone, Copy, MapPin, Building2 } from 'lucide-react';
import { useAppDialog } from '../hooks/useAppDialog';

interface AboutProps {
  isVendor?: boolean;
  vendorName?: string;
  vendorPhone?: string;
  vendorAddress?: string;
}

export default function About({ isVendor = false, vendorName, vendorPhone, vendorAddress }: AboutProps) {
  const [showSupport, setShowSupport] = useState(false);
  const { showAlert, dialog } = useAppDialog();

  const handleCopyPhone = async () => {
    const phoneToCopy = vendorPhone || '+91 9042141951';
    try {
      await navigator.clipboard.writeText(phoneToCopy);
      showAlert({ title: 'Copied', message: 'Phone number copied to clipboard!' });
    } catch {
      showAlert({ title: 'Copy failed', message: 'Could not copy the phone number. Please copy it manually.' });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-12 py-8">
      <section className="text-center space-y-4">
        <h2 className="text-4xl font-bold text-slate-900 tracking-tight">About DairyFlow</h2>
        <p className="text-lg text-slate-600 max-w-2xl mx-auto">
          DairyFlow is a modern, all-in-one management solution designed specifically for milk business owners. 
          We simplify the complexities of daily operations, so you can focus on what matters most—your customers.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 space-y-4">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center">
            <ShieldCheck size={24} />
          </div>
          <h3 className="text-xl font-bold text-slate-900">Reliable Records</h3>
          <p className="text-slate-600">
            Never lose a record again. Our secure database ensures your customer data, daily entries, 
            and billing information are always safe and accessible.
          </p>
        </div>

        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 space-y-4">
          <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
            <Zap size={24} />
          </div>
          <h3 className="text-xl font-bold text-slate-900">Instant Billing</h3>
          <p className="text-slate-600">
            Generate monthly bills in seconds. Automatically calculate totals, deduct advances, 
            and provide clear summaries for your customers.
          </p>
        </div>

        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 space-y-4">
          <div className="w-12 h-12 bg-violet-100 text-violet-600 rounded-xl flex items-center justify-center">
            <Heart size={24} />
          </div>
          <h3 className="text-xl font-bold text-slate-900">User Centric</h3>
          <p className="text-slate-600">
            Designed with simplicity in mind. Whether you're on a desktop or mobile, 
            managing your dairy business has never been easier.
          </p>
        </div>

        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 space-y-4">
          <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center">
            <Info size={24} />
          </div>
          <h3 className="text-xl font-bold text-slate-900">Our Mission</h3>
          <p className="text-slate-600">
            To empower local dairy businesses with digital tools that enhance efficiency, 
            transparency, and growth in the modern economy.
          </p>
        </div>
      </div>

      <section className="bg-slate-900 text-white p-12 rounded-3xl text-center space-y-6">
        <h3 className="text-2xl font-bold">Ready to streamline your business?</h3>
        <p className="text-slate-400 max-w-xl mx-auto">
          Join hundreds of dairy owners who have already transformed their daily operations with DairyFlow.
        </p>
        <div className="flex justify-center gap-4 pt-4">
          <div className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 rounded-xl font-bold transition-colors cursor-pointer">
            Get Started
          </div>
          <div 
            onClick={() => setShowSupport(true)}
            className="px-6 py-3 border border-slate-700 hover:bg-slate-800 rounded-xl font-bold transition-colors cursor-pointer"
          >
            {isVendor ? 'Contact Administrative Support' : 'Contact Vendor Support'}
          </div>
        </div>
      </section>

      <footer className="text-center text-slate-400 text-sm">
        <p>© 2026 DairyFlow Management System. All rights reserved.</p>
        <p className="mt-1 text-xs font-medium text-slate-500">Powered by SANTRIX TECH</p>
      </footer>

      {showSupport && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-[2rem] w-full max-w-md overflow-hidden shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <div className="p-6 md:p-8 space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-2xl font-bold text-slate-900">
                  {isVendor ? 'Administrative Support' : 'Contact Vendor Support'}
                </h3>
                <button 
                  onClick={() => setShowSupport(false)}
                  className="w-10 h-10 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-4">
                {isVendor ? (
                  <>
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <UserRound size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Admin Name</p>
                        <p className="font-bold text-slate-900">DairyFlow</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                        <Mail size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Email</p>
                        <a href="mailto:admindairyflow@gmail.com" className="font-bold text-emerald-700 hover:text-emerald-800">
                          admindairyflow@gmail.com
                        </a>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <Building2 size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Vendor Name</p>
                        <p className="font-bold text-slate-900">{vendorName || 'N/A'}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                        <Phone size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Vendor Phone</p>
                        <p className="font-bold text-slate-900">{vendorPhone || 'Not Provided'}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                        <MapPin size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Vendor Address</p>
                        <p className="font-bold text-slate-900 text-sm leading-relaxed whitespace-pre-line">
                          {vendorAddress || 'No address details provided.'}
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100">
                {isVendor ? (
                  <a
                    href="mailto:admindairyflow@gmail.com"
                    className="w-full bg-emerald-600 text-white flex items-center justify-center gap-2 py-3 rounded-xl font-bold shadow-lg shadow-emerald-100 hover:bg-emerald-700 active:scale-[0.98] transition-all"
                  >
                    <Mail size={18} /> Email Administrative Support
                  </a>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-3">
                    {vendorPhone && (
                      <a
                        href={`tel:${vendorPhone}`}
                        className="flex-1 bg-emerald-600 text-white flex items-center justify-center gap-2 py-3 rounded-xl font-bold shadow-lg shadow-emerald-100 hover:bg-emerald-700 active:scale-95 transition-all"
                      >
                        <Phone size={18} /> Call Vendor
                      </a>
                    )}
                    <button
                      onClick={handleCopyPhone}
                      className="flex-1 bg-white border-2 border-slate-200 text-slate-700 flex items-center justify-center gap-2 py-3 rounded-xl font-bold hover:bg-slate-50 hover:border-slate-300 active:scale-95 transition-all"
                    >
                      <Copy size={18} /> Copy Phone
                    </button>
                  </div>
                )}
                {dialog}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
