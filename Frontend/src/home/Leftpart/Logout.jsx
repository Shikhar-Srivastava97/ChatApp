import { useState } from "react";
import { BiLogOutCircle } from "react-icons/bi";
import axios from "axios";
import Cookies from "js-cookie";
import toast from "react-hot-toast";

function Logout() {
  const [loading, setLoading] = useState(false);
  const handleLogout = async () => {
    setLoading(true);
    try {
      await axios.post("/api/user/logout");
      localStorage.removeItem("ChatApp");
      Cookies.remove("jwt");
      toast.success("Logged out successfully");
      window.location.reload();
    } catch (error) {
      console.log("Error in Logout", error);
      toast.error("Error in logging out");
    } finally {
      setLoading(false);
    }
  };
  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      title="Sign out"
      className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[#F5A5A5] hover:bg-[#F5A5A5]/10 transition-colors disabled:opacity-50"
    >
      <BiLogOutCircle className="text-2xl" />
    </button>
  );
}

export default Logout;
