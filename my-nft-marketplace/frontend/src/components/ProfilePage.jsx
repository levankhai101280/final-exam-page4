import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import NFTCard from "./NFTCard";
import "./ProfilePage.css";

export default function ProfilePage({ contract, account }) {
  const [owned, setOwned] = useState([]);
  const [onSale, setOnSale] = useState([]);
  const [auctions, setAuctions] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  async function loadProfile() {
    if (!contract || !account) return;
    setLoading(true);
    try {
      const allIds = await contract.getAllTokens();
      const items = [];

      for (let i = 0; i < allIds.length; i++) {
        const id = allIds[i].toString();
        const [owner, price, uri] = await contract.getToken(id);
        const auction = await contract.getAuction(id);
        let metadata = {};

        try {
          const fetchUri = uri.startsWith("ipfs://")
            ? `https://ipfs.io/ipfs/${uri.slice(7)}`
            : uri;
          const res = await fetch(fetchUri);
          metadata = await res.json();
        } catch {
          metadata = { name: `Token #${id}`, image: "", description: "" };
        }

        items.push({
          tokenId: id,
          owner,
          price,
          auction,
          image: metadata.image || "", // ✅ thêm dòng này
        });
      }

      setOwned(items.filter((t) => t.owner.toLowerCase() === account.toLowerCase()));
      setOnSale(items.filter((t) => t.price > 0));
      setAuctions(items.filter((t) => t.auction.active));

      // Load lịch sử giao dịch (Bought events)
      const filter = contract.filters.Bought(null, null, null, null);
      const logs = await contract.queryFilter(filter, 0, "latest");
      const parsed = logs.map((e) => ({
        buyer: e.args.buyer,
        seller: e.args.seller,
        tokenId: e.args.tokenId.toString(),
        price: ethers.utils.formatEther(e.args.price),
      }));
      setHistory(parsed.reverse());
    } catch (err) {
      console.error("❌ Load profile error:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfile();
  }, [contract, account]);

  if (loading) return <p className="profile-loading">⏳ Đang tải hồ sơ...</p>;

  return (
    <div className="profile-container">
      <h2>👤 Hồ sơ người dùng</h2>
      <p className="profile-address">{account}</p>

      <section>
        <h3>🎨 NFT bạn sở hữu</h3>
        <div className="nft-grid">
          {owned.length ? owned.map((n) => (
            <NFTCard 
                key={n.tokenId} 
                token={n} 
                contract={contract} 
                account={account} 
                readonly={true}  // ✅ THÊM DÒNG NÀY
            />
          )) : <p>Không có NFT nào.</p>}
        </div>
      </section>

      <section>
        <h3>💰 NFT đang bán</h3>
        <div className="nft-grid">
          {onSale.length ? onSale.map((n) => (
            <NFTCard 
                key={n.tokenId} 
                token={n} 
                contract={contract} 
                account={account} 
                readonly={true}  // ✅ THÊM DÒNG NÀY
            />
          )) : <p>Không có NFT nào đang bán.</p>}
        </div>
      </section>

      <section>
        <h3>🏆 NFT đang đấu giá</h3>
        <div className="nft-grid">
          {auctions.length ? auctions.map((n) => (
            <NFTCard 
                key={n.tokenId} 
                token={n} 
                contract={contract} 
                account={account} 
                readonly={true}  // ✅ THÊM DÒNG NÀY
            />
          )) : <p>Không có đấu giá nào đang diễn ra.</p>}
        </div>
      </section>

      <section>
        <h3>🧾 Lịch sử giao dịch</h3>
        {history.length ? (
          <table className="tx-table">
            <thead>
              <tr>
                <th>Token ID</th>
                <th>Người mua</th>
                <th>Người bán</th>
                <th>Giá (ETH)</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h, i) => (
                <tr key={i}>
                  <td>{h.tokenId}</td>
                  <td>{h.buyer.slice(0, 6)}...{h.buyer.slice(-4)}</td>
                  <td>{h.seller.slice(0, 6)}...{h.seller.slice(-4)}</td>
                  <td>{h.price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p>Chưa có giao dịch nào.</p>}
      </section>
    </div>
  );
}
