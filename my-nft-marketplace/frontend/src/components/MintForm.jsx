import React, { useState } from 'react';
import axios from 'axios';
import { ethers } from 'ethers';
import './MintForm.css';

export default function MintForm({ contract, signer, onMinted }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [file, setFile] = useState(null);
  const [price, setPrice] = useState('');

  const PROXY_URL = import.meta.env.VITE_PROXY_URL || 'http://localhost:4000';

  async function uploadToProxy() {
    if (!file) throw new Error('No file selected');
    if (!file.type.startsWith('image/')) throw new Error('Only image files are allowed');

    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await axios.post(`${PROXY_URL}/pinFile`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const imageHash = res.data.hash;
      const metadata = { name, description: desc, image: `https://ipfs.io/ipfs/${imageHash}` };
      const res2 = await axios.post(`${PROXY_URL}/pinJSON`, metadata);
      return `ipfs://${res2.data.hash}`;
    } catch (e) {
      throw new Error(`Upload failed: ${e.message || 'Check server connection'}`);
    }
  }

  async function handleMint(e) {
    e.preventDefault();
    if (!contract || !signer) return alert('Please connect your wallet');
    const priceValue = parseFloat(price) || 0;
    if (priceValue > 0 && priceValue < 0.00000000001) {
      alert('Price too low! Consider setting to 0 or higher value.');
      return;
    }
    try {
      const tokenURI = await uploadToProxy();
      const priceWei = ethers.utils.parseEther(price || '0'); // Mặc định 0 nếu không nhập
      const tx = await contract.mint(tokenURI, priceWei);
      await tx.wait();
      alert('✅ Mint success!');
      setName('');
      setDesc('');
      setFile(null);
      setPrice('');
      setTimeout(() => {
        onMinted && onMinted();
      }, 1000);
    } catch (e) {
      console.error(e);
      alert(`❌ Error: ${e.message || 'Minting failed, check console for details'}`);
    }
  }

  return (
    <form onSubmit={handleMint} className="mint-form">
      <h3>🪙 Mint New NFT</h3>

      <input
        type="text"
        placeholder="NFT Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />

      <textarea
        placeholder="Description"
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        required
      />

      <label>Upload Image</label>
      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files[0])}
        required
      />

      <input
        type="text"
        placeholder="Price in ETH (optional, e.g., 0 or 0.01)"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
      />

      <button type="submit" disabled={!name || !desc || !file}>
        Mint NFT 🚀
      </button>
    </form>
  );
}