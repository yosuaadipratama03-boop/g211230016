
import { useEffect, useState } from "react";
import {
  useAccount,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import {
  isAddress,
  keccak256,
  stringToHex,
  parseAbi,
  type Address,
} from "viem";
import type { TrustResult } from "@/lib/trustScore";

const SEPOLIA_CHAIN_ID = 11155111;

const ZERO_HASH =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

const TRUST_REGISTRY_ABI = parseAbi([
  "function recordTrustScoreHash(address umkm, bytes32 scoreHash)",
  "function getTrustScoreRecord(address umkm) view returns ((bytes32 scoreHash, uint64 timestamp, uint32 version, address recordedBy))",
]);

const REGISTRAR_ROLE_ABI = parseAbi([
  "function REGISTRAR_ROLE() view returns (bytes32)",
  "function hasRole(bytes32 role, address account) view returns (bool)",
]);

interface TrustRegistryPanelProps {
  result: TrustResult;
}

export function TrustRegistryPanel({
  result,
}: TrustRegistryPanelProps) {
  const { address, chainId, isConnected } = useAccount();

  const {
    data: txHash,
    error: writeError,
    isPending: isWritePending,
    writeContract,
  } = useWriteContract();

  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    error: receiptError,
  } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const [submittedScoreHash, setSubmittedScoreHash] =
    useState<string | null>(null);

  const registryAddress = import.meta.env
    .VITE_TRUST_REGISTRY_ADDRESS as string | undefined;

  const validRegistryAddress =
    !!registryAddress && isAddress(registryAddress);

  // Hash dihitung dari hasil Trust Score yang diterima.
  // Data Trust Score lengkap tidak dikirim ke blockchain.
  const canonicalFactors = [...result.factors]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((factor) => ({
      key: factor.key,
      score: factor.score,
      max: factor.max,
      assessable: factor.assessable ?? true,
    }));

  const payload = JSON.stringify({
    schema: "EduChainTrustScoreV2",
    score: result.score,
    level: result.level,
    factors: canonicalFactors,
  });

  const scoreHash = keccak256(stringToHex(payload));

  useEffect(() => {
    console.log("[EduChain] Trust Score payload:", payload);
    console.log("[EduChain] Trust Score hash:", scoreHash);
  }, [payload, scoreHash]);

  const walletReady =
    isConnected &&
    !!address &&
    chainId === SEPOLIA_CHAIN_ID;

  const canSubmit =
    walletReady &&
    validRegistryAddress &&
    !isWritePending &&
    !isConfirming;

  const currentHashConfirmed =
    isConfirmed && submittedScoreHash === scoreHash;

  // Membaca record Trust Score dari kontrak Sepolia.
  const {
    data: storedRecord,
    isLoading: isReadingRecord,
    isFetching: isRefreshingRecord,
    error: readError,
    refetch: refetchStoredRecord,
  } = useReadContract({
    address: validRegistryAddress
      ? (registryAddress as Address)
      : undefined,
    abi: TRUST_REGISTRY_ABI,
    functionName: "getTrustScoreRecord",
    args: address ? [address] : undefined,
    query: {
      enabled: Boolean(
        validRegistryAddress &&
        address &&
        chainId === SEPOLIA_CHAIN_ID
      ),
    },
  });

  // Membaca role Registrar dari smart contract.
  const {
    data: registrarRole,
    isLoading: isReadingRegistrarRole,
    error: registrarRoleError,
  } = useReadContract({
    address: validRegistryAddress
      ? (registryAddress as Address)
      : undefined,
    abi: REGISTRAR_ROLE_ABI,
    functionName: "REGISTRAR_ROLE",
    query: {
      enabled: Boolean(
        validRegistryAddress &&
        chainId === SEPOLIA_CHAIN_ID
      ),
    },
  });

  // Memeriksa apakah wallet memiliki hak akses Registrar.
  const {
    data: hasRegistrarRole,
    isLoading: isCheckingRegistrarRole,
    error: hasRegistrarRoleError,
    refetch: refetchRegistrarRole,
  } = useReadContract({
    address: validRegistryAddress
      ? (registryAddress as Address)
      : undefined,
    abi: REGISTRAR_ROLE_ABI,
    functionName: "hasRole",
    args:
      registrarRole && address
        ? [registrarRole, address]
        : undefined,
    query: {
      enabled: Boolean(
        validRegistryAddress &&
        registrarRole &&
        address &&
        chainId === SEPOLIA_CHAIN_ID
      ),
    },
  });

  // Refresh data on-chain after a transaction is confirmed.
  useEffect(() => {
    if (isConfirmed) {
      void refetchStoredRecord();
      void refetchRegistrarRole();
    }
  }, [
    isConfirmed,
    txHash,
    refetchStoredRecord,
    refetchRegistrarRole,
  ]);

  // Data record Trust Score dari blockchain.
  const storedScoreHash = storedRecord?.scoreHash;
  const storedTimestamp = storedRecord?.timestamp;
  const storedVersion = storedRecord?.version;
  const storedRecordedBy = storedRecord?.recordedBy;

  const hasStoredRecord =
    !!storedScoreHash &&
    storedScoreHash.toLowerCase() !== ZERO_HASH.toLowerCase();

  const hashMatches =
    hasStoredRecord &&
    storedScoreHash.toLowerCase() === scoreHash.toLowerCase();

  const formattedTimestamp =
    storedTimestamp && storedTimestamp > 0n
      ? new Date(Number(storedTimestamp) * 1000).toLocaleString(
          "id-ID",
          {
            dateStyle: "medium",
            timeStyle: "medium",
          }
        )
      : null;

  const handleRecordHash = () => {
    if (
      !address ||
      !registryAddress ||
      !validRegistryAddress ||
      chainId !== SEPOLIA_CHAIN_ID
    ) {
      return;
    }

    setSubmittedScoreHash(scoreHash);

    writeContract({
      account: address,
      chain: {
        id: SEPOLIA_CHAIN_ID,
        name: "Sepolia",
        nativeCurrency: {
          name: "Sepolia Ether",
          symbol: "ETH",
          decimals: 18,
        },
        rpcUrls: {
          default: {
            http: [
              "https://ethereum-sepolia-rpc.publicnode.com",
            ],
          },
        },
      },
      address: registryAddress as Address,
      abi: TRUST_REGISTRY_ABI,
      functionName: "recordTrustScoreHash",
      args: [address, scoreHash],
    });
  };

  const errorMessage =
    writeError?.message ?? receiptError?.message;

  return (
    <section className="glass rounded-3xl border border-border p-6 md:p-7">
      <div className="mb-5">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">
            Trust Score On-Chain
          </h2>

          {currentHashConfirmed && (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              Transaksi berhasil
            </span>
          )}
        </div>

        <p className="text-sm text-muted-foreground">
          Catat hash Trust Score v2 ke kontrak TrustRegistry
          pada Sepolia Testnet untuk mendukung audit integritas data.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <p className="mb-1 text-xs text-muted-foreground">
            Wallet yang dicatat
          </p>
          <code className="break-all text-sm">
            {address ?? "Wallet belum terhubung"}
          </code>
        </div>

        <div>
          <p className="mb-1 text-xs text-muted-foreground">
            Kontrak TrustRegistry
          </p>
          <code className="break-all text-sm">
            {validRegistryAddress
              ? registryAddress
              : "Alamat kontrak belum valid. Periksa file .env."}
          </code>
        </div>

        <div>
          <p className="mb-1 text-xs text-muted-foreground">
            Hash Trust Score v2 saat ini
          </p>
          <code className="block break-all rounded-xl border border-border bg-background/50 p-3 text-xs">
            {scoreHash}
          </code>
        </div>

        {!isConnected && (
          <p className="text-sm text-amber-600">
            Hubungkan wallet terlebih dahulu.
          </p>
        )}

        {isConnected && chainId !== SEPOLIA_CHAIN_ID && (
          <p className="text-sm text-amber-600">
            Ganti jaringan wallet ke Sepolia Testnet.
          </p>
        )}

        <button
          type="button"
          onClick={handleRecordHash}
          disabled={!canSubmit}
          className="w-full rounded-xl bg-gradient-to-r from-primary to-primary-glow px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isWritePending
            ? "Menunggu konfirmasi wallet..."
            : isConfirming
              ? "Menunggu konfirmasi blockchain..."
              : "Catat Hash Trust Score ke Blockchain"}
        </button>

        {txHash && (
          <div className="rounded-xl border border-border p-3">
            <p className="mb-1 text-xs text-muted-foreground">
              Hash transaksi
            </p>

            <a
              href={`https://sepolia.etherscan.io/tx/${txHash}`}
              target="_blank"
              rel="noreferrer"
              className="break-all text-sm text-primary underline"
            >
              {txHash}
            </a>

            <p className="mt-2 text-xs text-muted-foreground">
              {isConfirming
                ? "Transaksi sedang menunggu konfirmasi."
                : isConfirmed
                  ? "Transaksi telah dikonfirmasi di Sepolia."
                  : "Periksa status transaksi melalui tautan explorer."}
            </p>
          </div>
        )}

        {errorMessage && (
          <div className="break-words rounded-xl border border-destructive/30 p-3 text-sm text-destructive">
            Transaksi gagal: {errorMessage}
          </div>
        )}

        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">
              Verifikasi Hash On-Chain
            </h3>

            {hashMatches && (
              <span className="rounded-full bg-green-500/10 px-3 py-1 text-xs font-medium text-green-600">
                Hash cocok
              </span>
            )}

            {hasStoredRecord && !hashMatches && (
              <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-600">
                Hash berbeda
              </span>
            )}
          </div>

          {/* Status hak akses Registrar */}
          <div className="rounded-lg border border-border p-3">
            <p className="mb-1 text-xs text-muted-foreground">
              Hak Akses Registrar
            </p>

            {isReadingRegistrarRole ||
            isCheckingRegistrarRole ? (
              <p className="text-sm text-muted-foreground">
                Sedang memeriksa hak akses wallet...
              </p>
            ) : registrarRoleError || hasRegistrarRoleError ? (
              <p className="text-sm text-destructive">
                Gagal membaca hak akses Registrar dari kontrak.
              </p>
            ) : hasRegistrarRole === true ? (
              <p className="text-sm font-medium text-green-600">
                Wallet memiliki REGISTRAR_ROLE.
              </p>
            ) : hasRegistrarRole === false ? (
              <p className="text-sm font-medium text-destructive">
                Wallet belum memiliki REGISTRAR_ROLE.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Hak akses belum dapat diperiksa.
              </p>
            )}
          </div>

          {!walletReady ? (
            <p className="text-sm text-muted-foreground">
              Hubungkan wallet dan pilih Sepolia untuk membaca
              record Trust Score.
            </p>
          ) : !validRegistryAddress ? (
            <p className="text-sm text-destructive">
              Alamat kontrak tidak valid. Periksa konfigurasi .env.
            </p>
          ) : isReadingRecord || isRefreshingRecord ? (
            <p className="text-sm text-muted-foreground">
              Membaca record dari blockchain Sepolia...
            </p>
          ) : readError ? (
            <p className="break-words text-sm text-destructive">
              Gagal membaca kontrak: {readError.message}
            </p>
          ) : !hasStoredRecord ? (
            <p className="text-sm text-muted-foreground">
              Belum ada hash Trust Score yang tercatat untuk
              wallet ini.
            </p>
          ) : (
            <>
              <div>
                <p className="mb-1 text-xs text-muted-foreground">
                  Hash yang tersimpan di blockchain
                </p>
                <code className="block break-all rounded-lg bg-background/50 p-3 text-xs">
                  {storedScoreHash}
                </code>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Versi record
                  </p>
                  <p className="text-sm font-medium">
                    {storedVersion?.toString() ?? "-"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    Waktu pencatatan
                  </p>
                  <p className="text-sm font-medium">
                    {formattedTimestamp ?? "Tidak tersedia"}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1 text-xs text-muted-foreground">
                  Dicatat oleh
                </p>
                <code className="break-all text-xs">
                  {storedRecordedBy ?? "-"}
                </code>
              </div>

              {hashMatches ? (
                <p className="text-sm text-green-600">
                  ✓ Hash Trust Score saat ini cocok dengan hash
                  yang tersimpan di blockchain.
                </p>
              ) : (
                <p className="text-sm text-amber-600">
                  Hash berbeda. Data Trust Score mungkin berubah
                  sejak pencatatan terakhir. Periksa snapshot
                  yang digunakan ketika transaksi dikirim.
                </p>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => void refetchStoredRecord()}
            disabled={
              !walletReady ||
              !validRegistryAddress ||
              isReadingRecord ||
              isRefreshingRecord
            }
            className="w-full rounded-xl border border-border px-4 py-2 text-sm font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
          >
            Periksa Ulang Hash dari Blockchain
          </button>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Blockchain menyimpan hash, bukan seluruh data Trust Score.
          Verifikasi membandingkan hash record on-chain dengan hash
          hasil perhitungan dari data Trust Score yang sedang
          ditampilkan. Hasil berbeda dapat terjadi jika data skor
          berubah sejak pencatatan terakhir.
        </p>
      </div>
    </section>
  );
}
