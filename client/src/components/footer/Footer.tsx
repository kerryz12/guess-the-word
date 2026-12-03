import { PrivacyPolicy } from "..";
import DarkModeToggle from "../darkmodetoggle/DarkModeToggle";

import "./Footer.css";

function Footer() {
  return (
    <footer className="site-footer">
      <p>Made by Kerry Zhang</p>
      <div className="footer-actions">
        <PrivacyPolicy />
        <DarkModeToggle />
      </div>
    </footer>
  );
}

export default Footer;
