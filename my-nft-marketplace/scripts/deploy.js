const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const Factory = await hre.ethers.getContractFactory("MyNFTMarketplace");
  const contract = await Factory.deploy(); // ethers v6 deploy xong luôn

  console.log("Contract deployed to:", contract.target); // ethers v6 dùng .target
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
