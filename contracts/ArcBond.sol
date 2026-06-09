// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Bonds: issuer sells bonds at face value, pays a coupon on redemption at maturity.
contract ArcBond {
    struct Series { address issuer; string name; uint256 faceValue; uint256 couponBps; uint256 maturity; uint256 sold; uint256 reserve; bool active; uint256 createdAt; }
    Series[] public series;
    struct Holding { uint256 seriesId; address holder; uint256 units; bool redeemed; }
    Holding[] public holdings;
    mapping(address => uint256[]) public myHoldings;
    event SeriesCreated(uint256 indexed id, address issuer, string name, uint256 faceValue);
    event Bought(uint256 indexed holdingId, uint256 seriesId, address buyer, uint256 units);
    event Redeemed(uint256 indexed holdingId, uint256 payout);
    function create(string calldata name, uint256 faceValue, uint256 couponBps, uint256 maturityDays) external payable {
        require(faceValue > 0 && maturityDays > 0, "Invalid");
        series.push(Series(msg.sender, name, faceValue, couponBps, block.timestamp + maturityDays*1 days, 0, msg.value, true, block.timestamp));
        emit SeriesCreated(series.length-1, msg.sender, name, faceValue);
    }
    function buy(uint256 id, uint256 units) external payable {
        Series storage s = series[id];
        require(s.active && units > 0 && msg.value == s.faceValue * units, "Wrong amount");
        s.sold += units; s.reserve += msg.value;
        uint256 hid = holdings.length;
        holdings.push(Holding(id, msg.sender, units, false));
        myHoldings[msg.sender].push(hid);
        emit Bought(hid, id, msg.sender, units);
    }
    function fund(uint256 id) external payable { require(series[id].issuer==msg.sender,"no"); series[id].reserve += msg.value; }
    function redeemValue(uint256 holdingId) public view returns (uint256) {
        Holding memory h = holdings[holdingId]; Series memory s = series[h.seriesId];
        return s.faceValue * h.units + (s.faceValue * h.units * s.couponBps / 10000);
    }
    function redeem(uint256 holdingId) external {
        Holding storage h = holdings[holdingId]; Series storage s = series[h.seriesId];
        require(h.holder==msg.sender && !h.redeemed, "Cannot redeem");
        require(block.timestamp >= s.maturity, "Not matured");
        uint256 payout = redeemValue(holdingId);
        require(s.reserve >= payout, "Reserve low");
        h.redeemed = true; s.reserve -= payout;
        (bool ok,) = payable(msg.sender).call{value: payout}(""); require(ok,"fail");
        emit Redeemed(holdingId, payout);
    }
    function getSeries(uint256 id) external view returns (Series memory) { return series[id]; }
    function getHolding(uint256 id) external view returns (Holding memory) { return holdings[id]; }
    function getMyHoldings(address u) external view returns (uint256[] memory) { return myHoldings[u]; }
    function totalSeries() external view returns (uint256) { return series.length; }
}