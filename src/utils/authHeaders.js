export const getAuthHeaders = () => {
  // Retrieve the JWT token stored by the AuthContext (usually saved in localStorage)
  const token = localStorage.getItem('token') || '';
  if (!token) {
    return {};
  }
  return {
    Authorization: `Bearer ${token}`,
  };
};

