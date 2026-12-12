import { Navigate, createBrowserRouter } from "react-router-dom";
import { HomePage } from "@/features/home/pages/HomePage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <HomePage />,
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);
