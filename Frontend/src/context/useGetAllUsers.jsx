import { useCallback, useEffect, useState } from "react";
import Cookies from "js-cookie";
import axios from "axios";
import { useAuth } from "./AuthProvider";

function useGetAllUsers() {
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [authUser] = useAuth();

  const fetchUsers = useCallback(async () => {
    if (!authUser) {
      setAllUsers([]);
      return;
    }
    setLoading(true);
    try {
      const token = Cookies.get("jwt");
      const response = await axios.get("/api/user/allusers", {
        withCredentials: true,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setAllUsers(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.log("Error in useGetAllUsers: " + error);
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  return [allUsers, loading, fetchUsers];
}

export default useGetAllUsers;
