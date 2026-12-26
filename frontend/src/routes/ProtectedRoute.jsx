import { Navigate } from "react-router-dom";
import { getToken, getRole, getHomePathByRole } from "../utils/authStorage";

const ProtectedRoute = ({ children, allowedRoles }) => {
  const token = getToken();
  const role = getRole();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={getHomePathByRole(role)} replace />;
  }

  return children;
};

export default ProtectedRoute;