// import { useState } from 'react'
// import heroImg from './assets/hero.png'
// import reactLogo from './assets/react.svg'
// import viteLogo from './assets/vite.svg'
// import './App.css'

// function App() {
//   const [count, setCount] = useState(0)

//   return (
//     <>
//       <section id="center">
//         <div className="hero">
//           <img src={heroImg} className="base" width="170" height="179" alt="" />
//           <img src={reactLogo} className="framework" alt="React logo" />
//           <img src={viteLogo} className="vite" alt="Vite logo" />
//         </div>
//         <div>
//           <h1>Get started</h1>
//           <p>
//             Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
//           </p>
//         </div>
//         <button
//           type="button"
//           className="counter"
//           onClick={() => setCount((count) => count + 1)}
//         >
//           Count is {count}
//         </button>
//       </section>

//       <div className="ticks"></div>

//       <section id="next-steps">
//         <div id="docs">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#documentation-icon"></use>
//           </svg>
//           <h2>Documentation</h2>
//           <p>Your questions, answered</p>
//           <ul>
//             <li>
//               <a href="https://vite.dev/" target="_blank">
//                 <img className="logo" src={viteLogo} alt="" />
//                 Explore Vite
//               </a>
//             </li>
//             <li>
//               <a href="https://react.dev/" target="_blank">
//                 <img className="button-icon" src={reactLogo} alt="" />
//                 Learn more
//               </a>
//             </li>
//           </ul>
//         </div>
//         <div id="social">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#social-icon"></use>
//           </svg>
//           <h2>Connect with us</h2>
//           <p>Join the Vite community</p>
//           <ul>
//             <li>
//               <a href="https://github.com/vitejs/vite" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#github-icon"></use>
//                 </svg>
//                 GitHub
//               </a>
//             </li>
//             <li>
//               <a href="https://chat.vite.dev/" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#discord-icon"></use>
//                 </svg>
//                 Discord
//               </a>
//             </li>
//             <li>
//               <a href="https://x.com/vite_js" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#x-icon"></use>
//                 </svg>
//                 X.com
//               </a>
//             </li>
//             <li>
//               <a href="https://bsky.app/profile/vite.dev" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#bluesky-icon"></use>
//                 </svg>
//                 Bluesky
//               </a>
//             </li>
//           </ul>
//         </div>
//       </section>

//       <div className="ticks"></div>
//       <section id="spacer"></section>
//     </>
//   )
// }

// export default App

import { BrowserRouter, Routes, Route } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import AppShell from "./layouts/AppShell";
import ProfilePage from "./pages/farmer/ProfilePage";
import AccountSettingsPage from "./pages/farmer/AccountSettingsPage";
import NotificationsPage from "./pages/farmer/NotificationsPage";
import MyReservationsPage from "./pages/farmer/MyReservationsPage";
import EquipmentListPage from "./pages/farmer/EquipmentListPage";
import EquipmentCalendarPage from "./pages/farmer/EquipmentCalendarPage";
import ReservationReviewPage from "./pages/farmer/ReservationReviewPage";
import PoolDetailsPage from "./pages/farmer/PoolDetailsPage";
import PoolJoinedPage from "./pages/farmer/PoolJoinedPage";
import RequestPoolPage from "./pages/farmer/RequestPoolPage";
import SearchPage from "./pages/farmer/SearchPage";
import {
  loginUser,
  registerFarmer,
  requestPasswordReset,
  requestPhoneCode,
  requestMyPhoneCode,
  verifyResetCode,
  completePasswordReset,
  getFarmerProfile,
  updateFarmerAccount,
  logoutUser,
  getFarmerNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getFarmerReservations,
  getEquipmentExplore,
  getPoolsExplore,
  getEquipmentDetail,
  getReservationQuote,
  createReservation,
  getPoolDetail,
  getPoolQuote,
  joinPool,
  getPoolRequestOptions,
  createPoolRequest,
  getSearchSuggestions,
  getAdminSummary,
  getAdminOverview,
  getAdminFarmers,
  getAdminFarmer,
  decideAdminFarmer,
  checkAdminFarmerRegistry,
  getAdminEquipment,
  getAdminEquipmentOptions,
  getAdminEquipmentRecord,
  createAdminEquipment,
  updateAdminEquipment,
  getAdminReservations,
  getAdminReservation,
  decideAdminReservation,
  getAdminPoolRequests,
  decideAdminPoolRequest,
  getAdminMonitoring,
  getAdminReports,
  downloadAdminReport,
  getAdminAuditLog,
  getAdminAnnouncements,
  sendAdminAnnouncement,
} from "./services/apiClient";
import AdminShell from "./layouts/AdminShell";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminPlaceholderPage from "./pages/admin/AdminPlaceholderPage";
import VerificationsPage from "./pages/admin/VerificationsPage";
import VerificationDetailPage from "./pages/admin/VerificationDetailPage";
import EquipmentManagePage from "./pages/admin/EquipmentManagePage";
import EquipmentFormPage from "./pages/admin/EquipmentFormPage";
import ApprovalsPage from "./pages/admin/ApprovalsPage";
import ApprovalDetailPage from "./pages/admin/ApprovalDetailPage";
import PoolManagePage from "./pages/admin/PoolManagePage";
import MonitoringPage from "./pages/admin/MonitoringPage";
import ReportsPage from "./pages/admin/ReportsPage";
import AuditLogPage from "./pages/admin/AuditLogPage";
import AdministrationPage from "./pages/admin/AdministrationPage";
import AnnouncementsPage from "./pages/admin/AnnouncementsPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage onLogin={loginUser} />} />
        <Route
          path="/register"
          element={
            <RegisterPage
              onRegister={registerFarmer}
              onRequestPhoneCode={requestPhoneCode}
            />
          }
        />
        <Route
          path="/reset-password"
          element={
            <ResetPasswordPage
              onRequestReset={requestPasswordReset}
              onVerifyResetCode={verifyResetCode}
              onCompleteReset={completePasswordReset}
            />
          }
        />

        <Route element={<AppShell />}>
          <Route
            path="/farmer/profile"
            element={
              <ProfilePage
                onLoadProfile={getFarmerProfile}
                onLogout={logoutUser}
              />
            }
          />
          <Route
            path="/farmer/updates"
            element={
              <NotificationsPage
                onLoadNotifications={getFarmerNotifications}
                onMarkRead={markNotificationRead}
                onMarkAllRead={markAllNotificationsRead}
              />
            }
          />
          <Route
            path="/farmer/reservations"
            element={
              <MyReservationsPage onLoadReservations={getFarmerReservations} />
            }
          />
          <Route
            path="/farmer/equipment"
            element={
              <EquipmentListPage
                onLoadEquipment={getEquipmentExplore}
                onLoadPools={getPoolsExplore}
              />
            }
          />
        </Route>

        <Route
          path="/farmer/account-settings"
          element={
            <AccountSettingsPage
              onLoadAccount={getFarmerProfile}
              onUpdateAccount={updateFarmerAccount}
              onRequestPhoneCode={requestMyPhoneCode}
            />
          }
        />

        <Route
          path="/farmer/equipment/:equipmentId"
          element={
            <EquipmentCalendarPage
              onLoadEquipmentDetail={getEquipmentDetail}
              onGetQuote={getReservationQuote}
            />
          }
        />

        <Route
          path="/farmer/reservations/review"
          element={
            <ReservationReviewPage
              onGetQuote={getReservationQuote}
              onCreateReservation={createReservation}
            />
          }
        />

        <Route
          path="/farmer/pools/:poolId"
          element={
            <PoolDetailsPage
              onLoadPoolDetail={getPoolDetail}
              onGetQuote={getPoolQuote}
              onJoinPool={joinPool}
            />
          }
        />

        <Route path="/farmer/pool-joined" element={<PoolJoinedPage />} />

        <Route
          path="/farmer/pools/request"
          element={
            <RequestPoolPage
              onLoadOptions={getPoolRequestOptions}
              onSubmit={createPoolRequest}
            />
          }
        />

        <Route
          path="/farmer/search"
          element={<SearchPage onLoadSuggestions={getSearchSuggestions} />}
        />

        {/* Admin pages (inside AdminShell) */}
        <Route
          element={
            <AdminShell onLoadSummary={getAdminSummary} onLogout={logoutUser} />
          }
        >
          <Route
            path="/admin/dashboard"
            element={<AdminDashboardPage onLoadOverview={getAdminOverview} />}
          />
          <Route
            path="/admin/verifications"
            element={<VerificationsPage onLoadFarmers={getAdminFarmers} />}
          />
          <Route
            path="/admin/verifications/:farmerId"
            element={
              <VerificationDetailPage
                onLoadFarmer={getAdminFarmer}
                onDecide={decideAdminFarmer}
                onCheckRegistry={checkAdminFarmerRegistry}
              />
            }
          />
          <Route
            path="/admin/equipment"
            element={
              <EquipmentManagePage onLoadEquipment={getAdminEquipment} />
            }
          />
          <Route
            path="/admin/equipment/new"
            element={
              <EquipmentFormPage
                onLoadOptions={getAdminEquipmentOptions}
                onCreate={createAdminEquipment}
              />
            }
          />
          <Route
            path="/admin/equipment/:equipmentId"
            element={
              <EquipmentFormPage
                onLoadOptions={getAdminEquipmentOptions}
                onLoadRecord={getAdminEquipmentRecord}
                onUpdate={updateAdminEquipment}
              />
            }
          />
          <Route
            path="/admin/reservations"
            element={
              <ApprovalsPage onLoadReservations={getAdminReservations} />
            }
          />
          <Route
            path="/admin/reservations/:reservationId"
            element={
              <ApprovalDetailPage
                onLoadReservation={getAdminReservation}
                onDecide={decideAdminReservation}
              />
            }
          />
          <Route
            path="/admin/pools"
            element={
              <PoolManagePage
                onLoadRequests={getAdminPoolRequests}
                onDecide={decideAdminPoolRequest}
              />
            }
          />
          <Route
            path="/admin/monitoring"
            element={<MonitoringPage onLoadMonitoring={getAdminMonitoring} />}
          />
          <Route
            path="/admin/reports"
            element={
              <ReportsPage
                onLoadReports={getAdminReports}
                onDownload={downloadAdminReport}
              />
            }
          />
          <Route
            path="/admin/audit-log"
            element={<AuditLogPage onLoadLog={getAdminAuditLog} />}
          />
          <Route
            path="/admin/announcements"
            element={
              <AnnouncementsPage
                onLoadAnnouncements={getAdminAnnouncements}
                onSend={sendAdminAnnouncement}
              />
            }
          />
          <Route
            path="/admin/administration"
            element={<AdministrationPage />}
          />
          {/* Any other /admin/... page shows "Coming soon" until it is built */}
          <Route path="/admin/*" element={<AdminPlaceholderPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
