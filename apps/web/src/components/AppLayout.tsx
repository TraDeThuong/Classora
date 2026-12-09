import { useState } from "react";
import type { MouseEvent } from "react";
import { Outlet } from "react-router-dom";

import Header from "./Header";
import Sidebar from "./Sidebar";

export default function AppLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  function toggleSidebar() {
    setIsSidebarOpen((open) => !open);
  }

  function closeSidebar() {
    setIsSidebarOpen(false);
  }

  function closeSidebarOnNavigation(event: MouseEvent<HTMLElement>) {
    if (event.target instanceof Element && event.target.closest("a")) {
      closeSidebar();
    }
  }

  return (
    <div
      className="
        relative flex h-screen flex-col overflow-hidden
        bg-gradient-brand-300
        lg:grid lg:grid-cols-[26rem_1fr] lg:grid-rows-[auto_1fr]
      "
    >
      {/* Header + sidebar dùng chung nền trang → liền thành khối chữ L ngược */}
      <header className="z-30 shrink-0 lg:col-span-2">
        <Header
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={toggleSidebar}
        />
      </header>

      {/* Desktop sidebar */}
      <aside className="hidden overflow-y-auto lg:block">
        <Sidebar />
      </aside>

      {/* Mobile overlay */}
      {isSidebarOpen && (
        <div
          onClick={closeSidebar}
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Mobile sidebar drawer */}
      <aside
        onClick={closeSidebarOnNavigation}
        className={`
          fixed left-0 top-0 z-50 h-screen w-[78%] max-w-[32rem]
          rounded-r-3xl border-r border-white/10 bg-brand-500/90
          p-3 shadow-2xl backdrop-blur-xl transition-all duration-300
          lg:hidden
          ${
            isSidebarOpen
              ? "translate-x-0 opacity-100"
              : "-translate-x-full opacity-0 pointer-events-none"
          }
        `}
      >
        <Sidebar />
      </aside>

      <main
        className="
          min-h-0 flex-1 overflow-y-auto
          rounded-t-3xl border-t border-cream/[0.06]
          bg-gradient-brand-100 px-4 py-5
          shadow-none
          sm:px-6 sm:py-7
          lg:rounded-tr-none lg:rounded-tl-[3.2rem] lg:border-l
          lg:px-[3.2rem] lg:pb-[4.8rem] lg:pt-[3.2rem]
        "
      >
        <div className="mx-auto flex w-full max-w-[200rem] flex-col gap-8 lg:gap-[3.2rem]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
