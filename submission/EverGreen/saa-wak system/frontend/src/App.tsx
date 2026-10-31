import React, { useState, useEffect, useCallback } from 'react';
import { User, Crop, Market, PriceRecord, Listing, Alert, StockItem } from './types';
import * as api from './lib/api';
import {
  getHasOnboarded,
  setHasOnboarded,
  loadUsers,
  loadCrops,
  loadMarkets,
  loadPrices,
  loadListings,
  loadAlerts,
  loadStockItems,
  getActiveUserId,
} from './lib/storage';
import { AppShell, NavTab } from './components/AppShell';
import { OnboardingModal } from './components/OnboardingModal';
import { ToastContainer, ToastMessage } from './components/Toast';
import { DemoBanner } from './components/DemoBanner';
import { ListingFormModal } from './components/ListingFormModal';
import { AlertFormModal } from './components/AlertFormModal';

// Pages
import { OverviewPage } from './pages/OverviewPage';
import { PricesPage } from './pages/PricesPage';
import { InsightsPage } from './pages/InsightsPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { StockPage } from './pages/StockPage';
import { AlertsPage } from './pages/AlertsPage';
import { ProfitCalculatorPage } from './pages/ProfitCalculatorPage';
import { MyListingsPage } from './pages/MyListingsPage';
import { MessagingPanel } from './components/MessagingPanel';
import { AiAssistantPanel } from './components/AiAssistantPanel';

export function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('overview');
  // Backend mode: PostgreSQL is the single source of truth — states start
  // empty and hydrate from the server. localStorage seeds apply only in
  // offline demo mode (no VITE_API_BASE_URL).
  const [allUsers, setAllUsers] = useState<User[]>(() => (api.USE_BACKEND ? [] : loadUsers()));
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    if (api.USE_BACKEND) return null;
    const users = loadUsers();
    const activeId = getActiveUserId();
    return users.find((u) => u.id === activeId) || users[0] || null;
  });
  const [crops, setCrops] = useState<Crop[]>(() => (api.USE_BACKEND ? [] : loadCrops()));
  const [markets, setMarkets] = useState<Market[]>(() => (api.USE_BACKEND ? [] : loadMarkets()));
  const [allPrices, setAllPrices] = useState<PriceRecord[]>(() => (api.USE_BACKEND ? [] : loadPrices()));
  const [listings, setListings] = useState<Listing[]>(() => (api.USE_BACKEND ? [] : loadListings()));
  const [alerts, setAlerts] = useState<Alert[]>(() => (api.USE_BACKEND ? [] : loadAlerts()));
  const [stockItems, setStockItems] = useState<StockItem[]>(() => (api.USE_BACKEND ? [] : loadStockItems()));

  const [isLoading, setIsLoading] = useState<boolean>(api.USE_BACKEND);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isEvaluatingAlerts, setIsEvaluatingAlerts] = useState<boolean>(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(new Date());
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Navigation contextual hints
  const [insightsCropId, setInsightsCropId] = useState<string>('crop-wheat');
  const [insightsMarketId, setInsightsMarketId] = useState<string>('market-hyd');

  // Quick modals accessible globally
  const [isGlobalListingModalOpen, setIsGlobalListingModalOpen] = useState(false);
  const [listingModalPrefill, setListingModalPrefill] = useState<Listing | null>(null);
  const [isGlobalAlertModalOpen, setIsGlobalAlertModalOpen] = useState(false);
  const [globalAlertPrefill, setGlobalAlertPrefill] = useState<{ cropId?: string; marketId?: string }>({});

  const addToast = (type: 'success' | 'error' | 'info', text: string) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Global toast bus — api.ts reports network failures here (never silently)
  useEffect(() => {
    api.registerToastListener((type, text) => addToast(type, text));
    return () => api.registerToastListener(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global auth-expired handler — reopen onboarding instead of desyncing
  useEffect(() => {
    const onAuthExpired = () => {
      addToast('info', 'Session expired — please sign in again.');
      setIsOnboardingOpen(true);
    };
    window.addEventListener(api.AUTH_EXPIRED_EVENT, onAuthExpired);
    return () => window.removeEventListener(api.AUTH_EXPIRED_EVENT, onAuthExpired);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initial load & background sync
  const loadInitialData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      await api.ensureDemoAuth();

      const results = await Promise.allSettled([
        api.getUsers(),
        api.getCurrentUser(),
        api.getCrops(),
        api.getMarkets(),
        api.getPrices(),
        api.getListings(),
        api.getAlerts(),
        api.getStockItems(),
      ]);

      const [uRes, curUserRes, cRes, mRes, pRes, lRes, aRes, sRes] = results;

      // Backend mode: identity must resolve from the server — never fall
      // back to localStorage state when it fails.
      if (api.USE_BACKEND) {
        const authFailed =
          curUserRes.status === 'rejected' ||
          (curUserRes.status === 'fulfilled' && !curUserRes.value);
        if (authFailed) {
          const err = curUserRes.status === 'rejected' ? (curUserRes.reason as api.ApiError) : null;
          setLoadError(
            err?.status === 401
              ? 'Could not verify your session. Retrying will auto sign in as a demo profile.'
              : 'Could not connect to the saa-wak server. Make sure the backend is running, then retry.'
          );
          return;
        }
      }

      if (uRes.status === 'fulfilled' && uRes.value?.length > 0) setAllUsers(uRes.value);
      if (curUserRes.status === 'fulfilled' && curUserRes.value) setCurrentUser(curUserRes.value);
      if (cRes.status === 'fulfilled' && cRes.value?.length > 0) setCrops(cRes.value);
      if (mRes.status === 'fulfilled' && mRes.value?.length > 0) setMarkets(mRes.value);
      if (pRes.status === 'fulfilled' && pRes.value?.length > 0) setAllPrices(pRes.value);
      if (lRes.status === 'fulfilled' && lRes.value?.length > 0) setListings(lRes.value);

      const loadedAlerts = aRes.status === 'fulfilled' && aRes.value?.length > 0 ? aRes.value : [];
      if (loadedAlerts.length > 0) setAlerts(loadedAlerts);

      if (sRes.status === 'fulfilled' && sRes.value?.length > 0) setStockItems(sRes.value);

      const activeUser = curUserRes.status === 'fulfilled' ? curUserRes.value : null;
      const loadedPrices = pRes.status === 'fulfilled' && pRes.value?.length > 0 ? pRes.value : undefined;

      // Evaluate alerts immediately in memory without duplicate network roundtrips
      if (activeUser) {
        const { alerts: evaluatedAlerts, triggeredCount } = await api.evaluateAlerts(
          activeUser.id,
          loadedAlerts.length > 0 ? loadedAlerts : undefined,
          loadedPrices
        );
        if (evaluatedAlerts && evaluatedAlerts.length > 0) setAlerts(evaluatedAlerts);

        if (!getHasOnboarded()) {
          setIsOnboardingOpen(true);
        } else if (triggeredCount > 0 && activeUser.role === 'farmer') {
          addToast('info', `${triggeredCount} price alert condition(s) currently met today!`);
        }
      }

      setLastRefreshedAt(new Date());
    } catch (err) {
      console.warn('Background sync warning:', err);
      if (api.USE_BACKEND) {
        setLoadError('Could not connect to the saa-wak server. Make sure the backend is running, then retry.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Refresh data handler
  const handleRefreshData = async () => {
    setIsRefreshing(true);
    try {
      const [pList, lList, sList] = await Promise.all([
        api.getPrices(),
        api.getListings(),
        api.getStockItems(),
      ]);
      setAllPrices(pList);
      setListings(lList);
      setStockItems(sList);

      if (currentUser) {
        const { alerts: evaluated, triggeredCount } = await api.evaluateAlerts(currentUser.id);
        setAlerts(evaluated);
        if (triggeredCount > 0 && currentUser.role === 'farmer') {
          addToast('info', `Refreshed! ${triggeredCount} price alert(s) triggered.`);
        } else {
          addToast('success', 'Crop prices, marketplace & stocks refreshed.');
        }
      } else {
        addToast('success', 'Crop prices & stocks refreshed.');
      }
      setLastRefreshedAt(new Date());
    } catch (err) {
      console.error('Refresh error:', err);
      addToast('error', 'Failed to refresh prices.');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Evaluate alerts action
  const handleEvaluateAlerts = async () => {
    if (!currentUser) return;
    setIsEvaluatingAlerts(true);
    try {
      const { alerts: evaluated, triggeredCount } = await api.evaluateAlerts(currentUser.id);
      setAlerts(evaluated);
      if (triggeredCount > 0) {
        addToast('success', `Evaluated! ${triggeredCount} alert condition(s) currently triggered.`);
      } else {
        addToast('info', 'Alerts evaluated against current mandi prices. None triggered.');
      }
    } catch (err) {
      console.error('Failed to evaluate alerts:', err);
      addToast('error', 'Error evaluating alerts.');
    } finally {
      setIsEvaluatingAlerts(false);
    }
  };

  // Switch demo user or newly registered user.
  // Backend mode: authenticate FIRST so the JWT matches the selected
  // profile — no state switch can happen without a valid session.
  const handleSelectUser = async (user: User) => {
    const demoEmailMap: Record<string, string> = {
      'user-01': 'farmer.ali@demo.saawak',
      'user-02': 'farmer.bachal@demo.saawak',
      'user-03': 'farmer.gulzar@demo.saawak',
      'user-04': 'buyer.tariq@demo.saawak',
      'user-05': 'buyer.sajjad@demo.saawak',
      'user-06': 'buyer.mumtaz@demo.saawak',
    };

    if (api.USE_BACKEND && demoEmailMap[user.id]) {
      try {
        const auth = await api.login(demoEmailMap[user.id], 'Demo@1234');
        setCurrentUser(auth.user as unknown as User);
      } catch (err) {
        console.error('Demo auth sync error:', err);
        addToast('error', `Could not sign in as ${user.displayName}. Profile not switched.`);
        throw new api.ApiError(`Could not sign in as ${user.displayName}.`, 401);
      }
    } else {
      setCurrentUser(user);
    }

    api.setCurrentUserId(user.id);
    setHasOnboarded(true);

    // Make sure new user is in allUsers state for role switchers and marketplace
    setAllUsers((prev) => (prev.some((u) => u.id === user.id) ? prev : [user, ...prev]));

    // If user is buyer and currently on a farmer-only tab, redirect to overview
    if (user.role === 'buyer' && (currentTab === 'alerts' || currentTab === 'my-listings')) {
      setCurrentTab('overview');
    }

    // Re-sync user-scoped data (stock) and re-evaluate alerts for the new user
    try {
      const [freshStock, { alerts: evaluated }] = await Promise.all([
        api.getStockItems(user.id).catch(() => null),
        api.evaluateAlerts(user.id),
      ]);
      if (freshStock !== null) setStockItems(freshStock);
      setAlerts(evaluated || []);
    } catch (err) {
      console.warn('Could not sync data for the new profile:', err);
      setAlerts([]);
    }

    addToast('success', `Active profile: ${user.displayName} (${user.role})`);
  };

  // Reset database back to seed
  const handleResetData = async () => {
    try {
      await api.resetDatabase();
      await loadInitialData();
      addToast('success', 'All data reset back to initial 336 seed records.');
    } catch (err) {
      console.error('Reset error:', err);
      addToast(
        'error',
        err instanceof api.ApiError && err.status === 400
          ? 'Seed reset is only available in offline demo mode (no backend connected).'
          : 'Failed to reset seed data.'
      );
    }
  };

  // Listing CRUD
  const handleCreateListing = async (
    data: Omit<Listing, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    try {
      const created = await api.createListing(data);
      setListings((prev) => [created, ...prev]);
      addToast('success', 'Produce listing published to Sindh marketplace!');
    } catch (err) {
      console.error('Failed to create listing:', err);
      addToast('error', 'Failed to create listing.');
      throw err;
    }
  };

  const handleUpdateListing = async (
    id: string,
    updates: Partial<Omit<Listing, 'id' | 'createdAt'>>
  ) => {
    try {
      const updated = await api.updateListing(id, updates);
      setListings((prev) => prev.map((l) => (l.id === id ? updated : l)));
      addToast('success', 'Listing updated successfully.');
    } catch (err) {
      console.error('Failed to update listing:', err);
      addToast('error', 'Failed to update listing.');
      throw err;
    }
  };

  const handleDeleteListing = async (id: string) => {
    try {
      await api.deleteListing(id);
      setListings((prev) => prev.filter((l) => l.id !== id));
      addToast('success', 'Produce listing removed.');
    } catch (err) {
      console.error('Failed to delete listing:', err);
      addToast('error', 'Failed to delete listing.');
      throw err;
    }
  };

  // Alert CRUD
  const handleCreateAlert = async (
    data: Omit<Alert, 'id' | 'createdAt' | 'lastEvaluatedPrice' | 'lastTriggeredAt'>
  ) => {
    try {
      await api.createAlert(data);
      // Immediately evaluate against the latest price; evaluation state
      // (lastEvaluatedPrice / lastTriggeredAt) persists to the backend.
      const { alerts: evaluated, triggeredCount } = await api.evaluateAlerts(
        currentUser.id,
        undefined,
        allPrices
      );
      setAlerts(evaluated);
      addToast(
        triggeredCount > 0 ? 'success' : 'info',
        triggeredCount > 0
          ? 'Price alert threshold created — condition met at the latest price!'
          : 'Price alert threshold created.'
      );
    } catch (err) {
      console.error('Failed to create alert:', err);
      addToast('error', 'Failed to create alert.');
      throw err;
    }
  };

  const handleToggleAlert = async (id: string, isEnabled: boolean) => {
    try {
      const updated = await api.updateAlert(id, { isEnabled });
      setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
      addToast('info', isEnabled ? 'Alert enabled.' : 'Alert paused.');
    } catch (err) {
      console.error('Failed to toggle alert:', err);
      addToast('error', 'Failed to update alert state.');
    }
  };

  const handleDeleteAlert = async (id: string) => {
    try {
      await api.deleteAlert(id);
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      addToast('success', 'Price alert removed.');
    } catch (err) {
      console.error('Failed to delete alert:', err);
      addToast('error', 'Failed to delete alert.');
    }
  };

  // Stock CRUD
  const handleCreateStockItem = async (
    data: Omit<StockItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    try {
      const created = await api.createStockItem(data);
      setStockItems((prev) => [created, ...prev]);
      addToast('success', `${currentUser.role === 'farmer' ? 'Farm harvest stock' : 'Warehouse commodity'} recorded!`);
    } catch (err) {
      console.error('Failed to create stock item:', err);
      addToast('error', 'Failed to record stock.');
      throw err;
    }
  };

  const handleUpdateStockItem = async (
    id: string,
    updates: Partial<Omit<StockItem, 'id' | 'createdAt'>>
  ) => {
    try {
      const updated = await api.updateStockItem(id, updates);
      setStockItems((prev) => prev.map((s) => (s.id === id ? updated : s)));
      addToast('success', 'Stock item updated successfully.');
    } catch (err) {
      console.error('Failed to update stock item:', err);
      addToast('error', 'Failed to update stock.');
      throw err;
    }
  };

  const handleAdjustStockQuantity = async (
    id: string,
    delta: number,
    reason: string,
    notes?: string
  ) => {
    try {
      const updated = await api.adjustStockQuantity(id, delta, reason, notes);
      setStockItems((prev) => prev.map((s) => (s.id === id ? updated : s)));
      addToast('info', `Stock adjusted by ${delta > 0 ? '+' : ''}${delta} (${reason})`);
    } catch (err) {
      console.error('Failed to adjust stock quantity:', err);
      addToast('error', 'Failed to adjust stock quantity.');
      throw err;
    }
  };

  const handleDeleteStockItem = async (id: string) => {
    try {
      await api.deleteStockItem(id);
      setStockItems((prev) => prev.filter((s) => s.id !== id));
      addToast('success', 'Stock record removed from inventory.');
    } catch (err) {
      console.error('Failed to delete stock item:', err);
      addToast('error', 'Failed to remove stock.');
      throw err;
    }
  };

  const handleConvertStockToListing = (stock: StockItem) => {
    const cropPrices = allPrices.filter((p) => p.cropId === stock.cropId).sort((a, b) => b.date.localeCompare(a.date));
    const marketPrice = cropPrices[0]?.price || 4000;

    const prefill: Listing = {
      id: '',
      sellerId: currentUser.id,
      cropId: stock.cropId,
      quantity: stock.quantity,
      unit: stock.unit,
      grade: stock.grade,
      askingPricePerUnit: marketPrice,
      marketId: markets[0]?.id || 'market-hyd',
      district: currentUser.district,
      description: `Produce from verified farm inventory (${stock.lotNumber || 'Batch'}, stored at ${stock.storageLocation}). ${stock.notes || ''}`.trim(),
      status: 'available',
      createdAt: '',
      updatedAt: '',
    };

    setListingModalPrefill(prefill);
    setIsGlobalListingModalOpen(true);
  };

  // Tab navigation helper
  const handleNavigate = (tab: NavTab, meta?: { cropId?: string; marketId?: string }) => {
    if (meta?.cropId) setInsightsCropId(meta.cropId);
    if (meta?.marketId) setInsightsMarketId(meta.marketId);
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Global Alert Modal trigger
  const handleOpenAlertModal = (cropId?: string, marketId?: string) => {
    setGlobalAlertPrefill({ cropId, marketId });
    setIsGlobalAlertModalOpen(true);
  };

  // Compute triggered alerts count for badge
  const userTriggeredAlertsCount = alerts.filter((a) => {
    if (!currentUser || a.userId !== currentUser.id || !a.isEnabled) return false;
    if (!a.lastEvaluatedPrice) return false;
    return (
      (a.condition === 'above' && a.lastEvaluatedPrice >= a.targetPrice) ||
      (a.condition === 'below' && a.lastEvaluatedPrice <= a.targetPrice)
    );
  }).length;

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] flex flex-col items-center justify-center p-6 text-center text-[#2F332C]">
        <span className="text-3xl mb-3">⚠️</span>
        <h2 className="text-xl font-bold text-[#2D452B]">saa-wak · ساوڪ — Connection Error</h2>
        <p className="text-xs text-[#767B70] mt-2 max-w-sm">{loadError}</p>
        <button
          onClick={() => loadInitialData()}
          className="mt-5 bg-[#2D452B] hover:bg-[#4A6B42] text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  if (isLoading || !currentUser) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] flex flex-col items-center justify-center p-6 text-center text-[#2F332C]">
        <span className="text-3xl mb-3">🌱</span>
        <h2 className="text-xl font-bold text-[#2D452B]">saa-wak · ساوڪ</h2>
        <p className="text-xs text-[#767B70] mt-1">Loading Sindh Mandi price records and agricultural seed data...</p>
      </div>
    );
  }

  return (
    <>
      {/* Main Shell */}
      <AppShell
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        currentUser={currentUser}
        allUsers={allUsers}
        onSelectUser={handleSelectUser}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        onRefreshData={handleRefreshData}
        isRefreshing={isRefreshing}
        alertCount={userTriggeredAlertsCount}
      >
        {/* FR-02 mandatory disclaimer: visible on every page/view */}
        <DemoBanner onResetData={handleResetData} lastRefreshedAt={lastRefreshedAt} />

        {currentTab === 'overview' && (
          <OverviewPage
            crops={crops}
            markets={markets}
            allPrices={allPrices}
            listings={listings}
            alerts={alerts}
            stockItems={stockItems}
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onOpenListingModal={() => setIsGlobalListingModalOpen(true)}
            onOpenAlertModal={() => handleOpenAlertModal()}
          />
        )}

        {currentTab === 'prices' && (
          <PricesPage
            crops={crops}
            markets={markets}
            allPrices={allPrices}
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onOpenAlertModal={handleOpenAlertModal}
          />
        )}

        {currentTab === 'insights' && (
          <InsightsPage
            crops={crops}
            markets={markets}
            allPrices={allPrices}
            currentUser={currentUser}
            initialCropId={insightsCropId}
            initialMarketId={insightsMarketId}
            onOpenAlertModal={handleOpenAlertModal}
          />
        )}

        {currentTab === 'marketplace' && (
          <MarketplacePage
            listings={listings}
            crops={crops}
            markets={markets}
            users={allUsers}
            allPrices={allPrices}
            currentUser={currentUser}
            onCreateListing={handleCreateListing}
            onUpdateListing={handleUpdateListing}
            onDeleteListing={handleDeleteListing}
          />
        )}

        {currentTab === 'stock' && (
          <StockPage
            stockItems={stockItems}
            crops={crops}
            markets={markets}
            allPrices={allPrices}
            currentUser={currentUser}
            onCreateStockItem={handleCreateStockItem}
            onUpdateStockItem={handleUpdateStockItem}
            onAdjustStockQuantity={handleAdjustStockQuantity}
            onDeleteStockItem={handleDeleteStockItem}
            onConvertToListing={handleConvertStockToListing}
          />
        )}

        {currentTab === 'alerts' && currentUser.role === 'farmer' && (
          <AlertsPage
            alerts={alerts}
            crops={crops}
            markets={markets}
            allPrices={allPrices}
            currentUser={currentUser}
            onCreateAlert={handleCreateAlert}
            onToggleAlert={handleToggleAlert}
            onDeleteAlert={handleDeleteAlert}
            onEvaluateAlerts={handleEvaluateAlerts}
            isEvaluating={isEvaluatingAlerts}
          />
        )}

        {currentTab === 'calculator' && (
          <ProfitCalculatorPage
            crops={crops}
            allPrices={allPrices}
          />
        )}

        {currentTab === 'my-listings' && currentUser.role === 'farmer' && (
          <MyListingsPage
            listings={listings}
            crops={crops}
            markets={markets}
            currentUser={currentUser}
            allPrices={allPrices}
            onCreateListing={handleCreateListing}
            onUpdateListing={handleUpdateListing}
            onDeleteListing={handleDeleteListing}
          />
        )}

        {currentTab === 'messages' && (
          <div className="p-4 md:p-6 max-w-5xl mx-auto">
            <MessagingPanel currentUser={currentUser} />
          </div>
        )}

        {currentTab === 'ai' && (
          <div className="p-4 md:p-6 max-w-4xl mx-auto">
            <AiAssistantPanel
              currentUser={currentUser}
              cropId={insightsCropId}
              marketId={insightsMarketId}
              onClose={() => setCurrentTab('overview')}
            />
          </div>
        )}
      </AppShell>

      {/* Onboarding & Demo Role Switcher Modal */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => {
          setIsOnboardingOpen(false);
          setHasOnboarded(true);
        }}
        users={allUsers}
        currentUserId={currentUser.id}
        onSelectUser={handleSelectUser}
      />

      {/* Global Listing Modal */}
      <ListingFormModal
        isOpen={isGlobalListingModalOpen}
        onClose={() => {
          setIsGlobalListingModalOpen(false);
          setListingModalPrefill(null);
        }}
        onSubmit={async (data) => {
          await handleCreateListing(data);
          setListingModalPrefill(null);
        }}
        initialData={listingModalPrefill}
        crops={crops}
        markets={markets}
        currentUser={currentUser}
      />

      {/* Global Alert Modal */}
      <AlertFormModal
        isOpen={isGlobalAlertModalOpen}
        onClose={() => setIsGlobalAlertModalOpen(false)}
        onSubmit={handleCreateAlert}
        crops={crops}
        markets={markets}
        currentUser={currentUser}
        allPrices={allPrices}
        initialCropId={globalAlertPrefill.cropId}
        initialMarketId={globalAlertPrefill.marketId}
      />

      {/* Floating Toast Notification Container */}
      <ToastContainer
        toasts={toasts}
        onDismiss={removeToast}
      />
    </>
  );
}

export default App;
