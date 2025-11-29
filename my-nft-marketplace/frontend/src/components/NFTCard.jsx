import React, { useState } from 'react';
import { ethers } from 'ethers';
import './NFTCard.css';
import AuctionPanel from "./AuctionPanel";
import Modal from './Modal';


export default function NFTCard({ token, contract, signer, onBought, account, readonly }) {
  const [loading, setLoading] = useState(false);
  const [showAuction, setShowAuction] = useState(false);

  async function buy() {
    if (!contract || !signer) return alert('⚠️ Vui lòng kết nối ví');
    if (!token.price || token.price === "0") return alert('NFT chưa được bán');

    try {
      setLoading(true);
      const c = contract.connect(signer);
      const tx = await c.buy(token.tokenId, { value: token.price });
      await tx.wait();
      alert('🎉 Mua thành công!');
      onBought && onBought();
    } catch (e) {
      console.error(e);
      alert('Lỗi: ' + (e.message || e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="nft-card">
      <img
        src={token.image || '/fallback.png'}
        alt={token.metadata?.name || `NFT #${token.tokenId}`}
        className="nft-image"
      />
      <div className="nft-card-content">
        <h4>{token.metadata?.name || `NFT #${token.tokenId}`}</h4>
        <p>{token.metadata?.description || 'Không có mô tả'}</p>

        <div className="nft-card-footer">
          {token.price && token.price !== "0" ? (
            <>
              <span className="nft-price">
                {ethers.utils.formatEther(token.price)} ETH
              </span>
              {!readonly && (
                <button
                  onClick={buy}
                  disabled={loading}
                  className="nft-buy-btn"
                >
                  {loading ? 'Đang mua...' : 'Mua ngay'}
                </button>
              )}
            </>
          ) : (
            <span className="nft-not-sale">❌ Chưa được bán</span>
          )}
        </div>

        {!readonly && (
          <button
            className="auction-toggle-btn"
            onClick={() => setShowAuction((prev) => !prev)}
          >
            {showAuction ? "🔒 Ẩn đấu giá" : "🏆 Xem đấu giá"}
          </button>
        )}

        {showAuction && (
          <Modal onClose={() => setShowAuction(false)}>
            <AuctionPanel tokenId={token.tokenId} account={account} />
          </Modal>
        )}
      </div>
    </div>
  );
}
