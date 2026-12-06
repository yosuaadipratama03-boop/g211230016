
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  useAccount,
  useChainId,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import {
  parseEther,
  formatEther,
  keccak256,
  toBytes,
  type Address,
  type Hex,
} from "viem";
import { sepolia } from "viem/chains";

const SEPOLIA_CHAIN_ID = 11155111;
const ZERO_ADDRESS =
  "0x0000000000000000000000000000000000000000" as Address;

const escrowAddress = (
  import.meta.env.VITE_ESCROW_CONTRACT_ADDRESS || ""
) as Address;

const validEscrowAddress = /^0x[a-fA-F0-9]{40}$/.test(escrowAddress);

// ABI minimal sesuai EscrowMilestone.sol yang sudah di-deploy.
const escrowAbi = [
  {
    type: "function",
    name: "projectCount",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "createProject",
    stateMutability: "nonpayable",
    inputs: [
      { name: "targetAmount", type: "uint256" },
      { name: "milestoneBps", type: "uint16[]" },
      { name: "durationSeconds", type: "uint64" },
      { name: "metadataURI", type: "string" },
    ],
    outputs: [{ name: "projectId", type: "uint256" }],
  },
  {
    type: "function",
    name: "fundProject",
    stateMutability: "payable",
    inputs: [{ name: "projectId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "getProject",
    stateMutability: "view",
    inputs: [{ name: "projectId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "owner", type: "address" },
          { name: "targetAmount", type: "uint256" },
          { name: "raisedAmount", type: "uint256" },
          { name: "releasedAmount", type: "uint256" },
          { name: "refundedAmount", type: "uint256" },
          { name: "deadline", type: "uint64" },
          { name: "createdAt", type: "uint64" },
          { name: "milestoneCount", type: "uint8" },
          { name: "releasedCount", type: "uint8" },
          { name: "status", type: "uint8" },
          { name: "metadataURI", type: "string" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "getMilestone",
    stateMutability: "view",
    inputs: [
      { name: "projectId", type: "uint256" },
      { name: "milestoneId", type: "uint256" },
    ],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "percentageBps", type: "uint16" },
          { name: "status", type: "uint8" },
          { name: "evidenceHash", type: "bytes32" },
          { name: "approvedBy", type: "address" },
          { name: "releasedAmount", type: "uint256" },
          { name: "released", type: "bool" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "getInvestorContribution",
    stateMutability: "view",
    inputs: [
      { name: "projectId", type: "uint256" },
      { name: "investor", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "submitMilestoneEvidence",
    stateMutability: "nonpayable",
    inputs: [
      { name: "projectId", type: "uint256" },
      { name: "milestoneId", type: "uint256" },
      { name: "evidenceHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "approveMilestone",
    stateMutability: "nonpayable",
    inputs: [
      { name: "projectId", type: "uint256" },
      { name: "milestoneId", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "releaseMilestone",
    stateMutability: "nonpayable",
    inputs: [
      { name: "projectId", type: "uint256" },
      { name: "milestoneId", type: "uint256" },
    ],
    outputs: [],
  },
] as const;

type ProjectView = {
  owner: Address;
  targetAmount: bigint;
  raisedAmount: bigint;
  releasedAmount: bigint;
  refundedAmount: bigint;
  deadline: bigint;
  createdAt: bigint;
  milestoneCount: number | bigint;
  releasedCount: number | bigint;
  status: number | bigint;
  metadataURI: string;
};

type MilestoneView = {
  percentageBps: number | bigint;
  status: number | bigint;
  evidenceHash: Hex;
  approvedBy: Address;
  releasedAmount: bigint;
  released: boolean;
};

// Styling bersama agar seluruh input dan tombol konsisten.
const inputClass =
  "block w-full min-w-0 rounded-xl border border-border bg-background px-3.5 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15";

const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-primary-glow px-4 py-3 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-background/40 px-4 py-3 text-sm font-semibold transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50";

const cardClass =
  "min-w-0 space-y-4 rounded-2xl border border-border/70 bg-background/25 p-4 sm:p-5";

const labelClass = "block min-w-0 space-y-2 text-sm font-medium";

const mutedClass = "text-sm leading-relaxed text-muted-foreground";

function friendlyError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : "Transaksi tidak berhasil.";

  if (/user rejected|user denied|rejected the request/i.test(message)) {
    return "Transaksi dibatalkan di wallet.";
  }

  if (/insufficient funds/i.test(message)) {
    return "Saldo SepoliaETH tidak cukup untuk nilai transaksi dan gas.";
  }

  if (/chain|network/i.test(message)) {
    return "Pilih jaringan Sepolia Testnet (Chain ID 11155111) di wallet.";
  }

  if (/AccessControl|missing role|revert/i.test(message)) {
    return "Kontrak menolak transaksi. Periksa status proyek, peran owner/verifier, saldo, dan indeks milestone.";
  }

  return message.slice(0, 500);
}

export function BlockchainEscrowPanel() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();

  const [projectId, setProjectId] = useState("1");
  const [targetEth, setTargetEth] = useState("0.1");
  const [durationDays, setDurationDays] = useState("30");
  const [metadataURI, setMetadataURI] = useState(
    "educhain://umkm-project/demo-001"
  );
  const [fundEth, setFundEth] = useState("0.01");
  const [milestoneIndex, setMilestoneIndex] = useState("0");
  const [evidenceReference, setEvidenceReference] = useState("");
  const [lastAction, setLastAction] = useState("");
  const [notice, setNotice] = useState("");

  const processedHash = useRef<string | undefined>(undefined);

  const projectIdNumber = /^\d+$/.test(projectId) ? Number(projectId) : 0;
  const validProjectId =
    Number.isSafeInteger(projectIdNumber) && projectIdNumber > 0;

  const milestoneIndexNumber = /^\d+$/.test(milestoneIndex)
    ? Number(milestoneIndex)
    : -1;

  const hasConfig = validEscrowAddress;
  const onSepolia = chainId === SEPOLIA_CHAIN_ID;
  const canWrite = hasConfig && isConnected && onSepolia;

  const {
    data: projectCount,
    isLoading: countLoading,
    error: countError,
    refetch: refetchCount,
  } = useReadContract({
    address: hasConfig ? escrowAddress : ZERO_ADDRESS,
    abi: escrowAbi,
    functionName: "projectCount",
    chainId: SEPOLIA_CHAIN_ID,
    query: { enabled: hasConfig },
  });

  const countNumber = Number(projectCount ?? 0n);
  const projectExists =
    hasConfig && validProjectId && projectIdNumber <= countNumber;

  const {
    data: projectData,
    isLoading: projectLoading,
    error: projectError,
    refetch: refetchProject,
  } = useReadContract({
    address: hasConfig ? escrowAddress : ZERO_ADDRESS,
    abi: escrowAbi,
    functionName: "getProject",
    args: [BigInt(validProjectId ? projectIdNumber : 1)],
    chainId: SEPOLIA_CHAIN_ID,
    query: { enabled: projectExists },
  });

  const project = projectData as unknown as ProjectView | undefined;
  const milestoneCount = Number(project?.milestoneCount ?? 0);

  const milestoneExists =
    projectExists &&
    milestoneIndexNumber >= 0 &&
    milestoneIndexNumber < milestoneCount;

  const {
    data: milestoneData,
    isLoading: milestoneLoading,
    error: milestoneError,
    refetch: refetchMilestone,
  } = useReadContract({
    address: hasConfig ? escrowAddress : ZERO_ADDRESS,
    abi: escrowAbi,
    functionName: "getMilestone",
    args: [
      BigInt(validProjectId ? projectIdNumber : 1),
      BigInt(milestoneIndexNumber >= 0 ? milestoneIndexNumber : 0),
    ],
    chainId: SEPOLIA_CHAIN_ID,
    query: { enabled: milestoneExists },
  });

  const milestone = milestoneData as unknown as MilestoneView | undefined;

  const {
    writeContract,
    data: txHash,
    isPending: isWalletPending,
    error: writeError,
    reset: resetWrite,
  } = useWriteContract();

  const {
    isLoading: isConfirming,
    isSuccess: receiptSuccess,
    error: receiptError,
  } = useWaitForTransactionReceipt({
    hash: txHash,
    chainId: SEPOLIA_CHAIN_ID,
    query: { enabled: Boolean(txHash) },
  });

  useEffect(() => {
    if (!receiptSuccess || !txHash || processedHash.current === txHash) {
      return;
    }

    processedHash.current = txHash;

    const refreshAfterReceipt = async () => {
      const refreshedCount = await refetchCount();

      if (lastAction === "create") {
        const latestCount = Number(refreshedCount.data ?? 0n);

        if (latestCount > 0) {
          setProjectId(String(latestCount));
        }
      }

      await refetchProject();
      await refetchMilestone();

      setNotice(`Transaksi berhasil dikonfirmasi di Sepolia: ${txHash}`);
    };

    void refreshAfterReceipt();
  }, [
    receiptSuccess,
    txHash,
    lastAction,
    refetchCount,
    refetchProject,
    refetchMilestone,
  ]);

  const transactionError =
    writeError || receiptError || countError || projectError || milestoneError;

  const transactionBusy = isWalletPending || isConfirming;

  const statusNames = useMemo(
    () => ["Created", "Funded", "Completed", "Cancelled"],
    []
  );

  const startWrite = (action: string) => {
    resetWrite();
    processedHash.current = undefined;
    setLastAction(action);
    setNotice("");
  };

  const submitCreateProject = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canWrite) return;

    const target = Number(targetEth);
    const days = Number(durationDays);

    if (
      !Number.isFinite(target) ||
      target <= 0 ||
      !Number.isInteger(days) ||
      days < 1 ||
      days > 365 ||
      !metadataURI.trim()
    ) {
      setNotice(
        "Masukkan target ETH > 0, durasi 1–365 hari, dan metadata proyek."
      );
      return;
    }

    startWrite("create");

    writeContract({
  address: escrowAddress,
  abi: escrowAbi,
  functionName: "createProject",
  args: [
    parseEther(targetEth),
    [5000, 3000, 2000],
    BigInt(days * 86400),
    metadataURI.trim(),
  ],
  chain: sepolia,
  account: address!,
});
  };

  const submitFunding = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canWrite || !projectExists) return;

    const amount = Number(fundEth);

    if (!Number.isFinite(amount) || amount <= 0) {
      setNotice("Jumlah pendanaan harus lebih besar dari 0 ETH.");
      return;
    }

    startWrite("fund");

    writeContract({
  address: escrowAddress,
  abi: escrowAbi,
  functionName: "fundProject",
  args: [BigInt(projectIdNumber)],
  value: parseEther(fundEth),
  chain: sepolia,
  account: address!,
});
  };

  const submitEvidence = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canWrite || !projectExists || !milestoneExists) return;

    const reference = evidenceReference.trim();

    if (reference.length < 8) {
      setNotice("Isi referensi bukti non-sensitif minimal 8 karakter.");
      return;
    }

    // Hanya hash referensi yang dicatat on-chain.
    // Jangan gunakan URL rahasia atau data pribadi.
    const evidenceHash = keccak256(toBytes(reference));

    startWrite("evidence");

    writeContract({
  address: escrowAddress,
  abi: escrowAbi,
  functionName: "submitMilestoneEvidence",
  args: [
    BigInt(projectIdNumber),
    BigInt(milestoneIndexNumber),
    evidenceHash,
  ],
  chain: sepolia,
  account: address!,
});
  };

  const approve = () => {
    if (!canWrite || !projectExists || !milestoneExists) return;

    startWrite("approve");

    writeContract({
  address: escrowAddress,
  abi: escrowAbi,
  functionName: "approveMilestone",
  args: [BigInt(projectIdNumber), BigInt(milestoneIndexNumber)],
  chain: sepolia,
  account: address!,
});
  };

  const release = () => {
    if (!canWrite || !projectExists || !milestoneExists) return;

    startWrite("release");

    writeContract({
  address: escrowAddress,
  abi: escrowAbi,
  functionName: "releaseMilestone",
  args: [BigInt(projectIdNumber), BigInt(milestoneIndexNumber)],
  chain: sepolia,
  account: address!,
});
  };

  return (
    <section className="glass w-full min-w-0 space-y-5 overflow-hidden rounded-3xl p-4 sm:p-5 lg:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 font-mono text-xs uppercase tracking-wider text-primary">
            Web3 · Sepolia Testnet
          </div>

          <h2 className="font-display text-xl font-bold sm:text-2xl">
            Smart Contract Escrow
          </h2>

          <p className={`${mutedClass} mt-2 max-w-2xl`}>
            Panel pengujian kontrak EscrowMilestone yang sudah di-deploy.
            Transaksi menggunakan SepoliaETH testnet, bukan dana nyata.
          </p>
        </div>

        <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
          Sepolia Testnet
        </span>
      </div>

      {/* Konfigurasi kontrak dan wallet */}
      <div className="grid min-w-0 gap-3 xl:grid-cols-2">
        <div className={cardClass}>
          <div className="text-sm font-semibold">Konfigurasi kontrak</div>

          {!hasConfig && (
            <p className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive">
              Alamat VITE_ESCROW_CONTRACT_ADDRESS belum valid. Periksa file .env
              frontend, lalu restart Vite.
            </p>
          )}

          {hasConfig && (
            <div className="break-all rounded-xl bg-background/60 p-3 font-mono text-xs leading-relaxed">
              {escrowAddress}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-muted-foreground">
              Jumlah proyek
            </span>

            <strong className="text-lg tabular-nums">
              {countLoading ? "Memuat…" : String(projectCount ?? "—")}
            </strong>
          </div>

          <button
            type="button"
            className={`${secondaryButtonClass} w-full`}
            onClick={() => void refetchCount()}
            disabled={!hasConfig || countLoading}
          >
            {countLoading ? "Memuat data…" : "Muat ulang jumlah proyek"}
          </button>
        </div>

        <div className={cardClass}>
          <div className="text-sm font-semibold">Status wallet</div>

          {!isConnected && (
            <p className="rounded-xl border border-border p-3 text-sm">
              Hubungkan wallet terlebih dahulu.
            </p>
          )}

          {isConnected && !onSepolia && (
            <p className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive">
              Wallet sedang berada di chain {chainId}. Pilih Sepolia Testnet
              (Chain ID 11155111).
            </p>
          )}

          {isConnected && onSepolia && (
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Wallet terhubung · Sepolia
              </span>

              <div className="break-all rounded-xl bg-background/60 p-3 font-mono text-xs leading-relaxed">
                {address}
              </div>
            </div>
          )}

          <p className="text-xs leading-relaxed text-muted-foreground">
            Transaksi tulis memerlukan persetujuan wallet dan biaya gas testnet.
          </p>
        </div>
      </div>

      {/* Buat proyek */}
      <form onSubmit={submitCreateProject} className={cardClass}>
        <div>
          <h3 className="text-base font-semibold">Buat proyek escrow testnet</h3>
          <p className={`${mutedClass} mt-1`}>
            Pembagian tiga milestone: 50%, 30%, dan 20% (total 100%).
          </p>
        </div>

        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            <span>Target (SepoliaETH)</span>
            <input
              className={inputClass}
              type="number"
              min="0.000001"
              step="any"
              value={targetEth}
              onChange={(e) => setTargetEth(e.target.value)}
              required
            />
          </label>

          <label className={labelClass}>
            <span>Durasi (hari)</span>
            <input
              className={inputClass}
              type="number"
              min="1"
              max="365"
              step="1"
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              required
            />
          </label>
        </div>

        <label className={labelClass}>
          <span>Metadata / ID proyek</span>
          <input
            className={inputClass}
            value={metadataURI}
            onChange={(e) => setMetadataURI(e.target.value)}
            maxLength={200}
            placeholder="educhain://umkm-project/demo-001"
            required
          />
          <span className="text-xs font-normal text-muted-foreground">
            Jangan masukkan data pribadi atau informasi rahasia.
          </span>
        </label>

        <div>
          <button
            className={buttonClass}
            type="submit"
            disabled={!canWrite || transactionBusy}
          >
            {transactionBusy ? "Transaksi berlangsung…" : "Buat proyek di Sepolia"}
          </button>
        </div>
      </form>

      {/* Baca proyek */}
      <div className={cardClass}>
        <div>
          <h3 className="text-base font-semibold">Baca dan uji proyek</h3>
          <p className={`${mutedClass} mt-1`}>
            Pilih ID proyek dan milestone untuk membaca data langsung dari
            kontrak.
          </p>
        </div>

        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            <span>ID proyek (projectId)</span>
            <input
              className={inputClass}
              inputMode="numeric"
              value={projectId}
              onChange={(e) =>
                setProjectId(e.target.value.replace(/[^0-9]/g, ""))
              }
            />
          </label>

          <label className={labelClass}>
            <span>Indeks milestone</span>
            <input
              className={inputClass}
              inputMode="numeric"
              value={milestoneIndex}
              onChange={(e) =>
                setMilestoneIndex(e.target.value.replace(/[^0-9]/g, ""))
              }
            />
            <span className="text-xs font-normal text-muted-foreground">
              Indeks dimulai dari 0.
            </span>
          </label>
        </div>

        <button
          type="button"
          className={`${secondaryButtonClass} w-full sm:w-auto`}
          onClick={() => {
            void refetchProject();
            void refetchMilestone();
          }}
          disabled={!projectExists}
        >
          Muat ulang data proyek
        </button>

        {countNumber === 0 && !countLoading && (
          <p className="rounded-xl border border-border p-3 text-sm text-muted-foreground">
            Belum ada proyek di kontrak ini. Buat proyek testnet terlebih dahulu.
          </p>
        )}

        {projectExists && projectLoading && (
          <p className={mutedClass}>Memuat proyek…</p>
        )}

        {projectExists && project && (
          <div className="min-w-0 rounded-2xl border border-border/70 bg-background/60 p-4 sm:p-5">
            <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="font-semibold">Ringkasan proyek</h4>
              <span className="w-fit rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs text-primary">
                Proyek #{projectIdNumber}
              </span>
            </div>

            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0 rounded-xl bg-background/70 p-3">
                <span className="text-xs text-muted-foreground">Target</span>
                <div className="mt-1 break-words text-lg font-bold tabular-nums">
                  {formatEther(project.targetAmount)} ETH
                </div>
              </div>

              <div className="min-w-0 rounded-xl bg-background/70 p-3">
                <span className="text-xs text-muted-foreground">Terkumpul</span>
                <div className="mt-1 break-words text-lg font-bold tabular-nums">
                  {formatEther(project.raisedAmount)} ETH
                </div>
              </div>

              <div className="min-w-0 rounded-xl bg-background/70 p-3">
                <span className="text-xs text-muted-foreground">Dana dilepas</span>
                <div className="mt-1 break-words text-lg font-bold tabular-nums">
                  {formatEther(project.releasedAmount)} ETH
                </div>
              </div>

              <div className="min-w-0 rounded-xl bg-background/70 p-3">
                <span className="text-xs text-muted-foreground">
                  Milestone dilepas
                </span>
                <div className="mt-1 text-lg font-bold tabular-nums">
                  {String(project.releasedCount)}/
                  {String(project.milestoneCount)}
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-3 border-t border-border/70 pt-4 text-sm">
              <div className="flex flex-col gap-1 sm:flex-row sm:justify-between">
                <span className="text-muted-foreground">Pemilik</span>
                <span className="break-all font-mono text-xs sm:max-w-[70%] sm:text-right">
                  {project.owner}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Status kontrak</span>
                <strong>
                  {statusNames[Number(project.status)] ??
                    `Status ${String(project.status)}`}
                </strong>
              </div>

              <div className="space-y-1">
                <span className="text-muted-foreground">Metadata proyek</span>
                <p className="break-all rounded-lg bg-background/70 p-3 font-mono text-xs leading-relaxed">
                  {project.metadataURI || "—"}
                </p>
              </div>
            </div>
          </div>
        )}

        {projectExists && milestoneLoading && (
          <p className={mutedClass}>Memuat milestone…</p>
        )}

        {milestoneExists && milestone && (
          <div className="min-w-0 rounded-2xl border border-border/70 p-4 sm:p-5">
            <h4 className="mb-4 font-semibold">
              Detail milestone indeks {milestoneIndexNumber}
            </h4>

            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-background/60 p-3">
                <span className="text-xs text-muted-foreground">Porsi dana</span>
                <p className="mt-1 text-lg font-bold">
                  {(Number(milestone.percentageBps) / 100).toFixed(2)}%
                </p>
              </div>

              <div className="rounded-xl bg-background/60 p-3">
                <span className="text-xs text-muted-foreground">Status enum</span>
                <p className="mt-1 text-lg font-bold">
                  {String(milestone.status)}
                </p>
              </div>

              <div className="rounded-xl bg-background/60 p-3">
                <span className="text-xs text-muted-foreground">
                  Dana dilepas
                </span>
                <p className="mt-1 font-semibold">
                  {milestone.released ? "Ya" : "Belum"}
                </p>
              </div>

              <div className="rounded-xl bg-background/60 p-3">
                <span className="text-xs text-muted-foreground">Persetujuan</span>
                <p className="mt-1 break-all font-mono text-xs">
                  {milestone.approvedBy === ZERO_ADDRESS
                    ? "Belum disetujui"
                    : milestone.approvedBy}
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-1">
              <span className="text-xs text-muted-foreground">Hash bukti</span>
              <p className="break-all rounded-lg bg-background/60 p-3 font-mono text-xs leading-relaxed">
                {milestone.evidenceHash}
              </p>
            </div>
          </div>
        )}

        {!projectExists && validProjectId && countNumber > 0 && (
          <p className="rounded-xl border border-border p-3 text-sm text-muted-foreground">
            ID proyek belum ada. Kontrak saat ini memiliki {countNumber} proyek.
          </p>
        )}
      </div>

      {/* Pendanaan */}
      <form onSubmit={submitFunding} className={cardClass}>
        <div>
          <h3 className="text-base font-semibold">Danai proyek</h3>
          <p className={`${mutedClass} mt-1`}>
            Kirim SepoliaETH ke kontrak escrow untuk proyek yang dipilih.
          </p>
        </div>

        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            <span>Jumlah dana (SepoliaETH)</span>
            <input
              className={inputClass}
              type="number"
              min="0.000001"
              step="any"
              value={fundEth}
              onChange={(e) => setFundEth(e.target.value)}
              required
            />
          </label>

          <div className="flex items-center rounded-xl border border-border/70 bg-background/40 p-3">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Transaksi memerlukan konfirmasi wallet dan biaya gas testnet.
              Pastikan ID proyek sudah benar.
            </p>
          </div>
        </div>

        <button
          className={buttonClass}
          type="submit"
          disabled={!canWrite || !projectExists || transactionBusy}
        >
          Kirim dana ke escrow
        </button>
      </form>

      {/* Bukti milestone */}
      <form onSubmit={submitEvidence} className={cardClass}>
        <div>
          <h3 className="text-base font-semibold">
            Kirim bukti milestone
          </h3>
          <p className={`${mutedClass} mt-1`}>
            Kontrak menyimpan hash bytes32 dari referensi bukti, bukan file bukti.
          </p>
        </div>

        <label className={labelClass}>
          <span>Referensi bukti non-sensitif</span>
          <input
            className={inputClass}
            value={evidenceReference}
            onChange={(e) => setEvidenceReference(e.target.value)}
            placeholder="mis. report-project-1-milestone-0-v1"
            maxLength={300}
          />
        </label>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Jangan masukkan NIB, tautan privat, data pribadi, atau informasi
          rahasia. Gunakan referensi yang benar-benar sesuai dengan bukti
          pekerjaan yang tersedia.
        </p>

        <button
          className={secondaryButtonClass}
          type="submit"
          disabled={!canWrite || !milestoneExists || transactionBusy}
        >
          Kirim hash bukti
        </button>
      </form>

      {/* Tindakan verifier */}
      <div className={cardClass}>
        <div>
          <h3 className="text-base font-semibold">Tindakan milestone</h3>
          <p className={`${mutedClass} mt-1`}>
            Persetujuan membutuhkan wallet dengan peran verifier. Pelepasan
            dana hanya dilakukan setelah syarat kontrak terpenuhi.
          </p>
        </div>

        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <button
            className={secondaryButtonClass}
            type="button"
            onClick={approve}
            disabled={!canWrite || !milestoneExists || transactionBusy}
          >
            Setujui milestone
          </button>

          <button
            className={buttonClass}
            type="button"
            onClick={release}
            disabled={!canWrite || !milestoneExists || transactionBusy}
          >
            Lepaskan dana milestone
          </button>
        </div>
      </div>

      {/* Status transaksi */}
      {(transactionBusy || notice || txHash || transactionError) && (
        <div className="min-w-0 space-y-3 rounded-2xl border border-border/70 bg-background/40 p-4 sm:p-5">
          <h3 className="font-semibold">Status transaksi</h3>

          {transactionBusy && (
            <p className="rounded-xl border border-border p-3 text-sm">
              {isWalletPending
                ? "Menunggu persetujuan transaksi di wallet…"
                : "Transaksi dikirim; menunggu konfirmasi Sepolia…"}
            </p>
          )}

          {notice && (
            <p className="break-all rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm leading-relaxed">
              {notice}
            </p>
          )}

          {txHash && (
            <div className="space-y-2">
              <span className="text-xs text-muted-foreground">
                Hash transaksi
              </span>
              <a
                className="block break-all font-mono text-xs leading-relaxed text-primary underline"
                href={`https://eth-sepolia.blockscout.com/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
              >
                {txHash}
              </a>
            </div>
          )}

          {transactionError && (
            <p className="break-words rounded-xl border border-destructive/30 p-3 text-sm text-destructive">
              {friendlyError(transactionError)}
            </p>
          )}
        </div>
      )}

      <p className="border-t border-border/70 pt-4 text-xs leading-relaxed text-muted-foreground">
        Catatan: panel ini hanya untuk Sepolia Testnet. Jangan gunakan dana
        nyata. Persetujuan memerlukan wallet verifier, sedangkan pengiriman
        bukti mengikuti hak akses pemilik proyek pada kontrak.
      </p>
    </section>
  );
}
