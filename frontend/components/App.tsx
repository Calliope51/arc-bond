"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "payable", inputs: [{ name: "name", type: "string" }, { name: "faceValue", type: "uint256" }, { name: "couponBps", type: "uint256" }, { name: "maturityDays", type: "uint256" }], outputs: [] },
  { name: "buy", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }, { name: "units", type: "uint256" }], outputs: [] },
  { name: "redeem", type: "function", stateMutability: "nonpayable", inputs: [{ name: "holdingId", type: "uint256" }], outputs: [] },
  { name: "redeemValue", type: "function", stateMutability: "view", inputs: [{ name: "holdingId", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "getSeries", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "issuer", type: "address" }, { name: "name", type: "string" }, { name: "faceValue", type: "uint256" }, { name: "couponBps", type: "uint256" }, { name: "maturity", type: "uint256" }, { name: "sold", type: "uint256" }, { name: "reserve", type: "uint256" }, { name: "active", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getHolding", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "seriesId", type: "uint256" }, { name: "holder", type: "address" }, { name: "units", type: "uint256" }, { name: "redeemed", type: "bool" }] }] },
  { name: "getMyHoldings", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256[]" }] },
  { name: "totalSeries", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

function Holding({ id }: { id: bigint }) {
  const { data: h, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getHolding", args: [id] });
  const { data: val } = useReadContract({ address: ADDR, abi: ABI, functionName: "redeemValue", args: [id] });
  const { data: s } = useReadContract({ address: ADDR, abi: ABI, functionName: "getSeries", args: h ? [h.seriesId] : undefined, query: { enabled: !!h } });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; refetch(); reset(); }, [isSuccess]); // eslint-disable-line
  if (!h || !s) return null;
  const matured = Number(s.maturity)*1000 <= Date.now();
  return (
    <div className="flex items-center gap-2 bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 text-sm">
      <div className="flex-1"><div className="font-bold">{s.name} × {h.units.toString()}</div><div className="text-xs text-gray-500">{h.redeemed?"Redeemed":matured?"Matured":`Matures ${new Date(Number(s.maturity)*1000).toLocaleDateString()}`}</div></div>
      <span className="text-emerald-400 font-bold">{val?formatEther(val):"0"} USDC</span>
      {!h.redeemed && matured && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"redeem",args:[id]})} disabled={isPending||isLoading} className="px-3 py-1.5 bg-emerald-500 text-black text-xs font-bold rounded-lg hover:bg-emerald-400 disabled:opacity-40">Redeem</button>}
    </div>
  );
}

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"buy"|"issue">("buy");
  const [viewId, setViewId] = useState("0");
  const [units, setUnits] = useState("1");
  const [form, setForm] = useState({ name: "", face: "10", coupon: "5", days: "30", reserve: "100" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalSeries" });
  const { data: s, refetch: rS } = useReadContract({ address: ADDR, abi: ABI, functionName: "getSeries", args: [BigInt(viewId||"0")] });
  const { data: myHoldings, refetch: rH } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyHoldings", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rS(); rH(); reset(); setForm({name:"",face:"10",coupon:"5",days:"30",reserve:"100"}); setTab("buy"); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">📜</span><span className="font-bold text-lg">Arc Bond</span><span className="text-xs bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} series</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-emerald-400 to-teal-500 bg-clip-text text-transparent">Bonds 📜</h1><p className="text-gray-400 text-sm mt-1">Buy bonds, earn coupon at maturity</p></div>
        {busy && <div className="text-center text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["buy","issue"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-emerald-500 text-black":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t==="issue"?"Issue Series":"Buy / Redeem"}</button>)}</div>
        {tab === "issue" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Series Name</label><input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Arc Bond 2026" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500" /></div>
          <div className="grid grid-cols-2 gap-3">{[["face","Face Value (USDC)"],["coupon","Coupon %"],["days","Maturity (days)"],["reserve","Coupon Reserve (USDC)"]].map(([k,l])=><div key={k} className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">{l}</label><input value={(form as any)[k]} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500" /></div>)}</div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.name,parseEther(form.face||"0"),BigInt(Math.floor(Number(form.coupon||"0")*100)),BigInt(form.days||"1")],value:parseEther(form.reserve||"0")})} disabled={!isConnected||busy||!form.name} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"...":"Issue Series 📜"}</button>
        </div>}
        {tab === "buy" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Series ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500" />
          {s && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><div><h3 className="font-bold text-lg">{s.name}</h3><p className="text-xs text-gray-500">by {fmt(s.issuer)}</p></div><span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded-full">{Number(s.couponBps)/100}% coupon</span></div>
            <div className="grid grid-cols-2 gap-3 text-center text-sm"><div className="bg-gray-800 rounded-xl p-3"><div className="text-xs text-gray-500">Face Value</div><div className="font-bold text-emerald-400">{formatEther(s.faceValue)} USDC</div></div><div className="bg-gray-800 rounded-xl p-3"><div className="text-xs text-gray-500">Matures</div><div className="font-bold">{new Date(Number(s.maturity)*1000).toLocaleDateString()}</div></div></div>
            <div className="flex gap-2"><input value={units} onChange={e=>setUnits(e.target.value)} type="number" min="1" className="w-20 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none" /><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"buy",args:[BigInt(viewId),BigInt(units||"1")],value:s.faceValue*BigInt(units||"1")})} disabled={!isConnected||busy} className="flex-1 py-2 bg-emerald-500 text-black font-bold rounded-xl hover:bg-emerald-400 disabled:opacity-40">{busy?"...":`Buy ${units} bond(s) — ${formatEther(s.faceValue*BigInt(units||"1"))} USDC`}</button></div>
          </div>}
          {myHoldings && myHoldings.length > 0 && <div className="space-y-2"><h2 className="text-xs text-gray-500 uppercase tracking-widest">My Bonds</h2>{myHoldings.slice().reverse().map(id => <Holding key={id.toString()} id={id} />)}</div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
