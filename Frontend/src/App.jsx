import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Left from "./home/Leftpart/Left";
import Right from "./home/Rightpart/Right";
import Sidebar from "./components/layout/Sidebar";
import ProfileCardModal from "./components/modals/ProfileCardModal";
import ForwardModal from "./components/modals/ForwardModal";
import CommandPalette from "./components/modals/CommandPalette";
import NewChatModal from "./components/modals/NewChatModal";
import SecurityModal from "./components/modals/SecurityModal";
import CallModal from "./components/modals/CallModal";
import Signup from "./components/Signup";
import Login from "./components/Login";
import { useAuth } from "./context/AuthProvider";
import { CallProvider } from "./context/CallContext";
import useGetAllUsers from "./context/useGetAllUsers";
import useGetSocketMessage from "./context/useGetSocketMessage";
import usePresence from "./hooks/usePresence";
import useConversation from "./zustand/useConversation";
import useUIStore from "./zustand/useUIStore";
import { initializeE2EE } from "./crypto/e2eeService";

function ChatWorkspace() {
  const [authUser] = useAuth();
  const [allUsers, loading, fetchUsers, contactsError] = useGetAllUsers();
  useGetSocketMessage(allUsers);
  usePresence();

  const { selectedConversation } = useConversation();
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setProfileModalUser,
    setForwardingMessage,
    setSecurityModalUser,
    setNewChatModalOpen,
    setReplyingTo,
    setE2eeDeviceInfo,
  } = useUIStore();

  // Initialize Signal Protocol identity & prekeys in IndexedDB on sign-in
  useEffect(() => {
    const userId = authUser?.user?._id;
    if (!userId) return;
    initializeE2EE(userId)
      .then((info) => {
        if (info) setE2eeDeviceInfo(info);
      })
      .catch((err) => {
        console.log("E2EE initialization error:", err?.message);
      });
  }, [authUser, setE2eeDeviceInfo]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        document.getElementById("chat-search-input")?.focus();
      } else if (e.key === "Escape") {
        setProfileModalUser(null);
        setForwardingMessage(null);
        setSecurityModalUser(null);
        setNewChatModalOpen(false);
        setReplyingTo(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    commandPaletteOpen,
    setCommandPaletteOpen,
    setProfileModalUser,
    setForwardingMessage,
    setSecurityModalUser,
    setNewChatModalOpen,
    setReplyingTo,
  ]);

  return (
    <CallProvider allUsers={allUsers}>
      <div className="h-screen w-screen overflow-hidden flex bg-[var(--bg-app)] text-[var(--text-primary)]">
        {/* Left Navigation Sidebar */}
        <Sidebar allUsers={allUsers} />

        {/* Middle Conversation List */}
        <div
          className={`${
            selectedConversation ? "hidden md:flex" : "flex w-full md:w-auto"
          } h-full shrink-0`}
        >
          <Left
            allUsers={allUsers}
            loading={loading}
            error={contactsError}
            refreshContacts={fetchUsers}
          />
        </div>

        {/* Right Chat Window */}
        <div
          className={`${
            selectedConversation ? "flex" : "hidden md:flex"
          } flex-1 h-full min-w-0`}
        >
          <Right allUsers={allUsers} />
        </div>

        {/* Modals & Overlays */}
        <ProfileCardModal />
        <ForwardModal allUsers={allUsers} />
        <CommandPalette allUsers={allUsers} />
        <NewChatModal allUsers={allUsers} refreshContacts={fetchUsers} />
        <SecurityModal />
        <CallModal />
      </div>
    </CallProvider>
  );
}

function App() {
  const [authUser] = useAuth();

  return (
    <>
      <Routes>
        <Route
          path="/"
          element={authUser ? <ChatWorkspace /> : <Navigate to="/login" />}
        />
        <Route
          path="/login"
          element={authUser ? <Navigate to="/" /> : <Login />}
        />
        <Route
          path="/signup"
          element={authUser ? <Navigate to="/" /> : <Signup />}
        />
      </Routes>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: "#181820",
            color: "#FFFFFF",
            border: "1px solid #292934",
            borderRadius: "14px",
            fontSize: "13px",
            boxShadow: "0 16px 40px rgba(0, 0, 0, 0.45)",
          },
          success: {
            iconTheme: {
              primary: "#7E69E8",
              secondary: "#FFFFFF",
            },
          },
          error: {
            iconTheme: {
              primary: "#F5A5A5",
              secondary: "#09090D",
            },
          },
        }}
      />
    </>
  );
}

export default App;
