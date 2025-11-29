// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract MyNFTMarketplace is ERC721URIStorage, ReentrancyGuard, Ownable {
    using Counters for Counters.Counter;
    Counters.Counter private _tokenIds;

    // tokenId => price (wei). price == 0 => not for sale
    mapping(uint256 => uint256) public tokenPrice;

    // Đấu giá
    struct Auction {
        address seller;
        uint256 minPrice;
        uint256 highestBid;
        address highestBidder;
        uint256 endTime;
        bool active;
    }

    mapping(uint256 => Auction) public auctions;

    event Minted(address indexed creator, uint256 indexed tokenId, string tokenURI);
    event Listed(uint256 indexed tokenId, uint256 price);
    event CancelListed(uint256 indexed tokenId);
    event Bought(address indexed buyer, address indexed seller, uint256 indexed tokenId, uint256 price);

    // Sự kiện đấu giá
    event AuctionStarted(uint256 indexed tokenId, uint256 minPrice, uint256 endTime);
    event BidPlaced(uint256 indexed tokenId, address indexed bidder, uint256 amount);
    event AuctionEnded(uint256 indexed tokenId, address indexed winner, uint256 amount);
    event AuctionCancelled(uint256 indexed tokenId);

    constructor() ERC721("MyNFTMarketplace", "MNFT") {}

    // --- Mint + List ---
    function mint(string calldata tokenURI, uint256 price) external returns (uint256) {
        require(bytes(tokenURI).length > 0, "Token URI cannot be empty");
        _tokenIds.increment();
        uint256 newId = _tokenIds.current();
        _safeMint(msg.sender, newId);
        _setTokenURI(newId, tokenURI);
        if (price > 0) {
            tokenPrice[newId] = price;
            emit Listed(newId, price);
        }
        emit Minted(msg.sender, newId, tokenURI);
        return newId;
    }

    // --- Bán trực tiếp ---
    function listForSale(uint256 tokenId, uint256 price) external {
        require(ownerOf(tokenId) == msg.sender, "Not owner");
        require(price > 0, "Price must be > 0");
        require(!auctions[tokenId].active, "Already in auction");
        tokenPrice[tokenId] = price;
        emit Listed(tokenId, price);
    }

    function cancelListing(uint256 tokenId) external {
        require(ownerOf(tokenId) == msg.sender, "Not owner");
        tokenPrice[tokenId] = 0;
        emit CancelListed(tokenId);
    }

    function buy(uint256 tokenId) external payable nonReentrant {
        uint256 price = tokenPrice[tokenId];
        address seller = ownerOf(tokenId);
        require(price > 0, "Not for sale");
        require(msg.value == price, "Incorrect ETH amount");
        require(seller != msg.sender, "Owner cannot buy");

        _transfer(seller, msg.sender, tokenId);
        tokenPrice[tokenId] = 0;

        (bool sent, ) = payable(seller).call{value: msg.value}("");
        require(sent, "Payment failed");

        emit Bought(msg.sender, seller, tokenId, price);
    }

    // --- Đấu giá ---
    function startAuction(uint256 tokenId, uint256 minPrice, uint256 durationInSeconds) external {
        require(ownerOf(tokenId) == msg.sender, "Not owner");
        require(!auctions[tokenId].active, "Auction already active");
        require(durationInSeconds >= 60, "Min 1 minute");

        auctions[tokenId] = Auction({
            seller: msg.sender,
            minPrice: minPrice,
            highestBid: 0,
            highestBidder: address(0),
            endTime: block.timestamp + durationInSeconds,
            active: true
        });

        tokenPrice[tokenId] = 0; // xóa listing nếu có
        emit AuctionStarted(tokenId, minPrice, block.timestamp + durationInSeconds);
    }

    function placeBid(uint256 tokenId) external payable nonReentrant {
        Auction storage auction = auctions[tokenId];
        require(auction.active, "No active auction");
        require(block.timestamp < auction.endTime, "Auction ended");
        require(msg.sender != auction.seller, "Seller cannot bid");
        require(msg.value >= auction.minPrice, "Below min price");
        require(msg.value > auction.highestBid, "Need higher bid");

        // Hoàn lại tiền bid trước đó
        if (auction.highestBid > 0) {
            (bool refund, ) = payable(auction.highestBidder).call{value: auction.highestBid}("");
            require(refund, "Refund failed");
        }

        auction.highestBid = msg.value;
        auction.highestBidder = msg.sender;

        emit BidPlaced(tokenId, msg.sender, msg.value);
    }

    function endAuction(uint256 tokenId) external nonReentrant {
        Auction storage auction = auctions[tokenId];
        require(auction.active, "Auction not active");
        require(block.timestamp >= auction.endTime, "Auction not ended yet");
        require(msg.sender == auction.seller, "Only seller can end");

        auction.active = false;

        if (auction.highestBidder != address(0)) {
            // Chuyển NFT cho người thắng
            _transfer(auction.seller, auction.highestBidder, tokenId);

            // Thanh toán cho người bán
            (bool sent, ) = payable(auction.seller).call{value: auction.highestBid}("");
            require(sent, "Payment failed");

            emit AuctionEnded(tokenId, auction.highestBidder, auction.highestBid);

            // 🟢 Tự động set lại giá bán (ví dụ 2x giá thắng)
            tokenPrice[tokenId] = auction.highestBid * 2;
        } else {
            emit AuctionCancelled(tokenId);
        }
    }

    function cancelAuction(uint256 tokenId) external {
        Auction storage auction = auctions[tokenId];
        require(auction.active, "Auction not active");
        require(msg.sender == auction.seller, "Not seller");
        require(block.timestamp < auction.endTime, "Already ended");
        auction.active = false;

        // Hoàn lại bid nếu có
        if (auction.highestBid > 0) {
            (bool refund, ) = payable(auction.highestBidder).call{value: auction.highestBid}("");
            require(refund, "Refund failed");
        }
        emit AuctionCancelled(tokenId);
    }

    // --- Thông tin ---
    function totalSupply() external view returns (uint256) {
        return _tokenIds.current();
    }

    function getToken(uint256 tokenId)
        external
        view
        returns (address owner, uint256 price, string memory uri)
    {
        require(_exists(tokenId), "Nonexistent token");
        owner = ownerOf(tokenId);
        price = tokenPrice[tokenId];
        uri = tokenURI(tokenId);
    }

    function getAuction(uint256 tokenId)
        external
        view
        returns (Auction memory)
    {
        require(_exists(tokenId), "Token not minted");

        return auctions[tokenId];
    }
    // --- Hỗ trợ trang Profile ---
    function getAllTokens() external view returns (uint256[] memory) {
        uint256 total = _tokenIds.current();
        uint256[] memory ids = new uint256[](total);
        for (uint256 i = 0; i < total; i++) {
            ids[i] = i + 1;
        }
        return ids;
    }

    function getUserTokens(address user) external view returns (uint256[] memory) {
        uint256 total = _tokenIds.current();
        uint256 count = 0;
        for (uint256 i = 1; i <= total; i++) {
            if (_exists(i) && ownerOf(i) == user) count++;
        }
        uint256[] memory result = new uint256[](count);
        uint256 index = 0;
        for (uint256 i = 1; i <= total; i++) {
            if (_exists(i) && ownerOf(i) == user) {
                result[index] = i;
                index++;
            }
        }
        return result;
    }
}
