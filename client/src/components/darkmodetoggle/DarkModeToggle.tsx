import { useDarkMode } from "./DarkModeContext";
import { Moon, Sun } from "lucide-react";
import "./DarkModeToggle.css";

const DarkModeToggle = () => {
  const { isDarkMode, toggleDarkMode } = useDarkMode();

  return (
    <button type="button" onClick={toggleDarkMode} className="theme-toggle">
      {isDarkMode ? (
        <Sun size={16} aria-hidden="true" />
      ) : (
        <Moon size={16} aria-hidden="true" />
      )}
      {isDarkMode ? "Light mode" : "Dark mode"}
    </button>
  );
};

export default DarkModeToggle;
