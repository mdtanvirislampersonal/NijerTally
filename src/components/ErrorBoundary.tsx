import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'একটি অপ্রত্যাশিত ত্রুটি ঘটেছে' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4FBF7] p-6">
          <div className="max-w-md w-full bg-white rounded-2xl p-6 shadow-sm border border-emerald-100 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-xl">
              !
            </div>
            <h2 className="text-lg font-bold text-[#0B2545] mb-2">দুঃখিত, একটি সমস্যা হয়েছে</h2>
            <p className="text-sm text-slate-600 mb-5 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#0B2545] text-white text-sm font-semibold hover:bg-[#133663] transition-colors"
            >
              পুনরায় লোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
