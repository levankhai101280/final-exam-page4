import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import "./AuctionPanel.css";
import CONTRACT_ABI from "../contractABI.json";

const CONTRACT_ADDRESS = "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9"; // địa chỉ deploy từ hardhat

export default function AuctionPanel({ tokenId, account }) {
  const [auction, setAuction] = useState(null);
  const [owner, setOwner] = useState("");
  const [bidAmount, setBidAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [remaining, setRemaining] = useState("");

  // 🧩 Hàm tạo contract instance
  async function getContract() {
    if (!window.ethereum) throw new Error("MetaMask chưa được kết nối!");
    const provider = new ethers.providers.Web3Provider(window.ethereum);
    const signer = provider.getSigner();
    return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
  }

  // 📦 Lấy thông tin đấu giá và chủ sở hữu
  async function fetchAuction() {
    try {
      const contract = await getContract();
      const a = await contract.getAuction(tokenId);
      const [ownerAddr] = await contract.getToken(tokenId);

      setOwner(ownerAddr);
      setAuction({
        seller: a.seller,
        minPrice: ethers.utils.formatEther(a.minPrice),
        highestBid: ethers.utils.formatEther(a.highestBid),
        highestBidder: a.highestBidder,
        endTime: Number(a.endTime),
        active: a.active,
      });
    } catch (err) {
      console.error("⚠️ Lỗi khi load auction:", err);
    }
  }

  useEffect(() => {
    if (tokenId) fetchAuction();
  }, [tokenId]);

  // 🚀 Bắt đầu đấu giá (chỉ chủ sở hữu mới được)
  async function handleStartAuction() {
    const minPrice = prompt("💰 Nhập giá khởi điểm (ETH):");
    const duration = prompt("⏱️ Nhập thời gian (giây):", "300");
    if (!minPrice || !duration) return;
    setLoading(true);
    try {
      const contract = await getContract();
      const tx = await contract.startAuction(
        tokenId,
        ethers.utils.parseEther(minPrice),
        Number(duration)
      );
      await tx.wait();
      alert("✅ Đấu giá đã bắt đầu!");
      fetchAuction();
    } catch (err) {
      console.error(err);
      alert("Lỗi: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  }

  // 💸 Đặt giá đấu
  async function handlePlaceBid() {
    if (!bidAmount) return alert("Nhập giá đấu hợp lệ!");
    setLoading(true);
    try {
      const contract = await getContract();
      const tx = await contract.placeBid(tokenId, {
        value: ethers.utils.parseEther(bidAmount),
      });
      await tx.wait();
      alert("🎉 Đặt giá thành công!");
      setBidAmount("");
      fetchAuction();
    } catch (err) {
      console.error(err);
      alert("Lỗi: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  }

  // 🏁 Kết thúc đấu giá
  async function handleEndAuction() {
    setLoading(true);
    try {
      const contract = await getContract();
      const tx = await contract.endAuction(tokenId);
      await tx.wait();
      alert("🏁 Đấu giá kết thúc!");
      fetchAuction();
    } catch (err) {
      console.error(err);
      alert("Lỗi: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  }

  // ❌ Hủy đấu giá
  async function handleCancelAuction() {
    setLoading(true);
    try {
      const contract = await getContract();
      const tx = await contract.cancelAuction(tokenId);
      await tx.wait();
      alert("🛑 Đã hủy đấu giá!");
      fetchAuction();
    } catch (err) {
      console.error(err);
      alert("Lỗi: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  }

  // ⏳ Đếm ngược thời gian
  useEffect(() => {
    if (!auction?.endTime) return;
    const interval = setInterval(() => {
      const now = Math.floor(Date.now() / 1000);
      const diff = auction.endTime - now;
      if (diff <= 0) setRemaining("⏰ Hết hạn");
      else {
        const m = Math.floor(diff / 60);
        const s = diff % 60;
        setRemaining(`${m}m ${s}s`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [auction?.endTime]);

  // 🔒 Kiểm tra quyền bắt đầu đấu giá
  const canStartAuction =
    account?.toLowerCase() === owner?.toLowerCase() &&
    (!auction?.active || !auction?.seller);

  if (!auction)
    return <div className="auction-loading">⏳ Đang tải dữ liệu đấu giá...</div>;

  return (
    <div className="auction-panel">
      <h3>🏆 Đấu giá NFT #{tokenId}</h3>

      {auction.active ? (
        <>
          <p><strong>👤 Người bán:</strong> {auction.seller}</p>
          <p><strong>💰 Giá khởi điểm:</strong> {auction.minPrice} ETH</p>
          <p><strong>🔥 Giá cao nhất:</strong>{" "}
            {auction.highestBid > 0 ? `${auction.highestBid} ETH` : "Chưa có ai đấu"}
          </p>
          <p><strong>⏳ Còn lại:</strong> {remaining}</p>

          <div className="bid-actions">
            <input
              type="number"
              placeholder="Nhập giá ETH"
              value={bidAmount}
              onChange={(e) => setBidAmount(e.target.value)}
            />
            <button onClick={handlePlaceBid} disabled={loading}>
              🪙 Đặt giá
            </button>
          </div>

          {/* Nếu người bán đang đấu giá => có thể kết thúc hoặc hủy */}
          {account?.toLowerCase() === auction.seller.toLowerCase() && (
            <div className="seller-actions">
              <button onClick={handleEndAuction} disabled={loading}>
                ✅ Kết thúc đấu giá
              </button>
              <button onClick={handleCancelAuction} disabled={loading}>
                ❌ Hủy đấu giá
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="no-auction">
          <p>Hiện NFT này chưa có đấu giá nào.</p>
          {canStartAuction ? (
            <button onClick={handleStartAuction} disabled={loading}>
              Bắt đầu đấu giá
            </button>
          ) : (
            <p>Bạn không có quyền bắt đầu đấu giá NFT này.</p>
          )}
        </div>
      )}
    </div>
  );
}
