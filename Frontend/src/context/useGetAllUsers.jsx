import { useCallback, useEffect, useState } from "react";
import Cookies from "js-cookie";
import axios from "axios";
import { useAuth } from "./AuthProvider";

function useGetAllUsers() {
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [authUser] = useAuth();

  const fetchUsers = useCallback(async () => {
    if (!authUser) {
      setAllUsers([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = Cookies.get("jwt");
      const response = await axios.get("/api/contacts", {
        withCredentials: true,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setAllUsers(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.log("Error in useGetAllUsers: " + error);
      setError(error?.response?.data?.error || "Failed to load contacts");
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  return [allUsers, loading, fetchUsers, error];
}

export default useGetAllUsers;
