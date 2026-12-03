import { Link } from "react-router-dom";
import DarkModeToggle from "../darkmodetoggle/DarkModeToggle";

import "./Footer.css";

function Footer() {
  return (
    <footer className="site-footer">
      <p>Made by Kerry Zhang</p>
      <div className="footer-actions">
        <Link to="/privacy-policy">Privacy policy</Link>
        <DarkModeToggle />
      </div>
    </footer>
  );
}

export default Footer;
