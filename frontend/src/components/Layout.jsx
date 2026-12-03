import { useState } from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import './Layout.css';

export function Layout({
  activeItem,
  onSelectItem,
  pageTitle,
  onReturnHome,
  children,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className={`layout ${isCollapsed ? 'layout--collapsed' : ''}`.trim()}>
      <Sidebar
        activeItem={activeItem}
        onSelectItem={onSelectItem}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onReturnHome={onReturnHome}
      />

      <div className="layout__main">
        <Header
          title={pageTitle}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenProfile={() => onSelectItem('settings')}
        />
        <main className="layout__content">{children}</main>
      </div>
    </div>
  );
}
