import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import makeBlockie from "ethereum-blockies-base64";
import NFTCard from "./components/NFTCard";
import MintForm from "./components/MintForm";
import Sidebar from "./components/Sidebar";
import CONTRACT_ABI from "./contractABI.json";
import "./App.css";
import ProfilePage from "./components/ProfilePage";

const CONTRACT_ADDRESS = "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9";

export default function App() {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [account, setAccount] = useState(null);
  const [ensName, setEnsName] = useState(null);
  const [balance, setBalance] = useState(null);
  const [tokens, setTokens] = useState([]);
  const [activeMenu, setActiveMenu] = useState("Explore");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Khởi tạo provider
  useEffect(() => {
    async function checkConnection() {
      if (window.ethereum) {
        const p = new ethers.providers.Web3Provider(window.ethereum);
        setProvider(p); // Vẫn set state để dùng chỗ khác

        // Kiểm tra xem đã kết nối trước đó chưa
        const accounts = await p.listAccounts();
        if (accounts.length > 0) {
          // QUAN TRỌNG: Truyền trực tiếp p vào hàm connect
          connect(p); 
        }
      }
    }
    checkConnection();
  }, []);

  // Lắng nghe event Minted
  useEffect(() => {
    if (!contract) return;
    const handleMinted = () => loadTokens();
    contract.on("Minted", handleMinted);
    return () => contract.off("Minted", handleMinted);
  }, [contract]);

  // Kết nối ví
  async function connect(providerInput = null) {
    // 1. Kiểm tra xem providerInput có phải là Web3Provider hợp lệ không
    // Nếu không (hoặc là null), ta sẽ khởi tạo mới từ window.ethereum
    let currentProvider = providerInput;

    if (!currentProvider && window.ethereum) {
      currentProvider = new ethers.providers.Web3Provider(window.ethereum);
    }

    // Nếu vẫn không có provider (do chưa cài Metamask)
    if (!currentProvider) return alert("Vui lòng cài đặt MetaMask!");

    try {
      // Cập nhật state provider để dùng cho các hàm khác
      setProvider(currentProvider);

      // Yêu cầu quyền truy cập ví
      await currentProvider.send("eth_requestAccounts", []);
      
      const s = currentProvider.getSigner();
      setSigner(s);
      
      const addr = await s.getAddress();
      setAccount(addr);

      const c = new ethers.Contract(
        CONTRACT_ADDRESS,
        CONTRACT_ABI.abi || CONTRACT_ABI,
        s
      );
      setContract(c);

      // Gọi các hàm phụ trợ
      fetchBalance(addr, currentProvider);
      fetchEnsName(addr, currentProvider);
      
    } catch (error) {
      console.error("Lỗi kết nối:", error);
    }
  }

  async function fetchBalance(addr, p) {
    if (!p || !addr) return;
    const bal = await p.getBalance(addr);
    setBalance(ethers.utils.formatEther(bal));
  }

  async function fetchEnsName(addr, p) {
    if (!p || !addr) return;
    try {
      const name = await p.lookupAddress(addr);
      setEnsName(name);
    } catch {
      setEnsName(null);
    }
  }

  // Load NFT
  async function loadTokens() {
  if (!contract) return;
  const total = await contract.totalSupply();
  const arr = [];
  for (let i = 1; i <= total.toNumber(); i++) {
    const token = await contract.getToken(i);
    const owner = token[0];
    const price = token[1].toString();
    let uri = token[2];
    let metadata = {};

    try {
      const fetchUri = uri.startsWith("ipfs://")
        ? `https://ipfs.io/ipfs/${uri.substring(7)}`
        : uri;
      const res = await fetch(fetchUri);
      if (!res.ok) throw new Error('Failed to fetch metadata');
      metadata = await res.json();
    } catch (e) {
      console.warn(`Failed to load metadata for token ${i}, using fallback`, e);
      metadata = { name: `Token ${i}`, description: "", image: "" };
    }

    let image = metadata.image || "";
    if (image.startsWith("ipfs://"))
      image = `https://ipfs.io/ipfs/${image.substring(7)}`;
    arr.push({ tokenId: i, owner, price, uri, metadata, image });
  }
  setTokens(arr);
}

  useEffect(() => {
    if (contract) loadTokens();
  }, [contract]);

  // Lọc NFT theo menu
  const filteredTokens = tokens.filter((t) => {
    if (activeMenu === "My NFTs" && account) return t.owner === account;
    if (activeMenu === "Profile" && account) return t.owner === account;
    if (["Explore", "Listings"].includes(activeMenu)) return true;
    return true;
  });
  function disconnect() {
    setAccount(null);
    setSigner(null);
    setBalance(null);
    setEnsName(null);
    // Không cần setContract(null) nếu bạn muốn giữ contract ở chế độ read-only, 
    // nhưng tốt nhất là reset để tránh nhầm lẫn.
    setContract(null); 
  }
  return (
    <div className="flex">
      {/* Sidebar */}
      <Sidebar active={activeMenu} onSelect={setActiveMenu} />

      {/* Nội dung chính */}
      <main className="flex-1 ml-56 max-w-6xl mx-auto p-6">
        {/* HEADER */}
        <header className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">{activeMenu}</h1>
          <div>
            {account ? (
              <div className="relative"> {/* Bỏ group và cursor-pointer ở đây */}
                
                {/* Nút bấm để Bật/Tắt menu */}
                <button 
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)} // Bấm thì đảo trạng thái
                  className="flex items-center gap-2 px-4 py-2 bg-gray-800 rounded-full border border-gray-700 hover:border-blue-500 transition focus:outline-none"
                >
                  <img 
                    src={makeBlockie(account)} 
                    alt="Avatar" 
                    className="w-6 h-6 rounded-full" 
                  />
                  <span className="font-mono font-bold text-white">
                    {ensName || `${account.slice(0, 6)}...${account.slice(-4)}`}
                  </span>
                  {/* Thêm mũi tên nhỏ cho xịn */}
                  <span className="text-xs text-gray-400">▼</span>
                </button>

                {/* Dropdown Menu - Chỉ hiện khi isDropdownOpen === true */}
                {isDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-gray-900 border border-gray-700 rounded-lg shadow-2xl z-50 overflow-hidden">
                    {/* Phần Balance */}
                    <div className="p-4 border-b border-gray-700 bg-gray-800/50">
                      <p className="text-xs text-gray-400 uppercase tracking-wider">Your Balance</p>
                      <p className="font-bold text-xl text-white mt-1">
                        {balance ? parseFloat(balance).toFixed(4) : "0.00"} <span className="text-sm text-blue-400">ETH</span>
                      </p>
                    </div>

                    {/* Các nút hành động */}
                    <div className="py-1">
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(account);
                          setIsDropdownOpen(false); // Đóng menu sau khi bấm
                        }}
                        className="w-full text-left px-4 py-3 text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition flex items-center gap-2"
                      >
                        <span>📋</span> Copy Address
                      </button>
                      
                      <button 
                        onClick={() => {
                          disconnect();
                          setIsDropdownOpen(false); // Đóng menu sau khi bấm
                        }}
                        className="w-full text-left px-4 py-3 text-sm text-red-400 hover:bg-gray-800 hover:text-red-300 transition flex items-center gap-2"
                      >
                        <span>❌</span> Disconnect
                      </button>
                    </div>
                  </div>
                )}

                {/* Lớp phủ tàng hình để đóng menu khi click ra ngoài */}
                {isDropdownOpen && (
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setIsDropdownOpen(false)}
                  ></div>
                )}
              </div>
            ) : (
              <button onClick={() => connect()} >Connect Wallet</button>
            )}
          </div>
        </header>

        {/* PROFILE */}
        {activeMenu === "Profile" && account && (
          <ProfilePage contract={contract} account={account} />
          
        )}

        {/* CREATE */}
        {activeMenu === "Create" && (
          <section className="mb-6">
            {account ? (
              <MintForm
                contract={contract}
                signer={signer}
                onMinted={() => loadTokens()}
              />
            ) : (
              <div className="text-center text-gray-600 bg-white p-6 rounded-lg shadow">
                <p>🔒 Vui lòng kết nối ví của bạn để mint NFT mới.</p>
              </div>
            )}
          </section>
        )}

        {/* NFT LISTS */}
        {(activeMenu === "Explore" ||
          activeMenu === "Listings" ||
          activeMenu === "My NFTs" ||
          activeMenu === "Profile") && (
          <section>
          <h2 className="text-xl font-semibold mb-4">NFTs</h2>
          <button onClick={loadTokens} className="px-3 py-1 mb-4 bg-blue-600 text-white rounded hover:bg-blue-700">
            🔄 Refresh NFTs
          </button>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {filteredTokens.map((t) => (
              <NFTCard
                key={t.tokenId}
                token={t}
                contract={contract}
                signer={signer}
                account={account}      // ✅ thêm dòng này
                onBought={() => loadTokens()}
              />
            ))}
            {filteredTokens.length === 0 && (
              <p className="text-gray-600 text-center col-span-3">
                Không có NFT nào để hiển thị.
              </p>
            )}
          </div>
        </section>
        )}
      </main>
    </div>
  );
}
