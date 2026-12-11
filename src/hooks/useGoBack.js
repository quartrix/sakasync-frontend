import { useLocation, useNavigate } from "react-router-dom";

// Goes back to the previous page. If there is none (opened directly), goes to `fallback`.
export default function useGoBack(fallback = "/") {
  const navigate = useNavigate();
  const location = useLocation();

  return () => {
    if (location.key !== "default") {
      navigate(-1);
    } else {
      navigate(fallback, { replace: true });
    }
  };
}
