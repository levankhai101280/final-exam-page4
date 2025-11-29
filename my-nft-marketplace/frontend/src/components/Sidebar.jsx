import React from "react";
import {
  FaCompass,
  FaThLarge,
  FaListUl,
  FaAnchor,
  FaPercent,
  FaPen,
  FaUser,
  FaCog,
  FaQuestionCircle,
} from "react-icons/fa";

export default function Sidebar({ active, onSelect }) {
  const menu = [
    { icon: FaCompass, label: "Explore" },
    { icon: FaPen, label: "Create" },
    { icon: FaUser, label: "Profile" },
  ];

  return (
    <div className="fixed top-0 left-0 h-screen w-56 bg-gray-900 text-gray-300 flex flex-col justify-between p-4 shadow-lg">
      <div>
        {/* Logo */}
        <div className="flex items-center space-x-2 mb-8">
          <div className="bg-blue-600 p-2 rounded-full text-white text-2xl">⛵</div>
          <h1 className="text-lg font-semibold">MyNFT</h1>
        </div>

        {/* Menu */}
        <nav className="flex flex-col space-y-2">
          {menu.map((m) => {
            const Icon = m.icon;
            const isActive = active === m.label;
            return (
              <button
                key={m.label}
                onClick={() => onSelect(m.label)}
                className={`flex items-center space-x-3 px-3 py-2 rounded-md transition ${
                  isActive
                    ? "bg-blue-600 text-white"
                    : "hover:bg-gray-700 hover:text-white"
                }`}
              >
                <Icon className="text-lg" />
                <span className="text-sm font-medium">{m.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom icons */}
      <div className="flex flex-col space-y-2">
        <button
          onClick={() => alert("⚙️ Settings page coming soon")}
          className="flex items-center space-x-3 px-3 py-2 rounded-md hover:bg-gray-700"
        >
          <FaCog />
          <span className="text-sm">Settings</span>
        </button>
        <button
          onClick={() => alert("❓ Help & FAQs coming soon")}
          className="flex items-center space-x-3 px-3 py-2 rounded-md hover:bg-gray-700"
        >
          <FaQuestionCircle />
          <span className="text-sm">Help</span>
        </button>
      </div>
    </div>
  );
}
