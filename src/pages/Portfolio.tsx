
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  ArrowLeft, Wallet, Layers, Activity, CheckCircle2, Clock,
  Copy, Check, PieChart as PieIcon, BarChart3, Globe,
  ShieldCheck, RefreshCw, ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { formatEther, zeroAddress } from "viem";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  CartesianGrid,
} from "recharts";

import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card";
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import { escrowAbi } from "@/lib/contractAbis";
import {
  ESCROW_ADDRESS,
  CONTRACT_CHAIN_ID,
  PROJECT_STATUS,
  explorerAddress,
} from "@/lib/contracts";

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
};

const PIE_COLORS = [
  "hsl(158 84% 52%)",
  "hsl(35 95% 60%)",
  "hsl(180 80% 55%)",
  "hsl(265 80% 65%)",
  "hsl(200 85% 58%)",
  "hsl(20 90% 60%)",
];

const distributionChartConfig: ChartConfig = {
  value: { label: "Kontribusi", color: "hsl(158 84% 52%)" },
};

const statusChartConfig: ChartConfig = {
  count: { label: "Jumlah proyek", color: "hsl(158 84% 52%)" },
};

const formatEth = (value: bigint) => {
  return Number(formatEther(value)).toFixed(4);
};

const shortenAddress = (value: string) => {
  if (!value) return "-";
  return `${value.slice(0, 8)}...${value.slice(-6)}`;
};

const getStatusStyle = (status: number) => {
  switch (status) {
    case 0:
      return "bg-primary/10 text-primary border-primary/30";
    case 1:
      return "bg-blue-500/10 text-blue-400 border-blue-500/30";
    case 2:
      return "bg-accent/10 text-accent border-accent/30";
    case 3:
      return "bg-destructive/10 text-destructive border-destructive/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
};

const formatProjectName = (
  metadataURI: string,
  projectId: number
): string => {
  const metadata = metadataURI?.trim();

  if (!metadata) {
    return `Proyek #${projectId}`;
  }

  // Jika metadata berupa URI EduChain, ambil nama dari bagian terakhir.
  if (metadata.startsWith("educhain://")) {
    const slug = metadata
      .split("/")
      .pop()
      ?.replace(/[.,]+$/, "")
      .trim();

    if (!slug) {
      return `Proyek #${projectId}`;
    }

    const cleanedSlug = slug
      .replace(new RegExp(`\\s+${projectId}$`), "")
      .replace(/-/g, " ")
      .trim();

    return cleanedSlug
      .split(/\s+/)
      .map((word) =>
        word.charAt(0).toUpperCase() + word.slice(1)
      )
      .join(" ");
  }

  // Metadata berupa nama biasa tetap ditampilkan apa adanya.
  return metadata;
};

const Portfolio = () => {
  const [copied, setCopied] = useState(false);

  const { address, isConnected, chainId } = useAccount();
  const walletAddress = address ?? "";

  // Alamat kontrak publik. Jika belum dikonfigurasi,
  // pembacaan kontrak dinonaktifkan.
  const escrowAddress = ESCROW_ADDRESS ?? zeroAddress;

  // 1. Membaca jumlah seluruh proyek di blockchain.
  const {
    data: projectCountData,
    isLoading: countLoading,
    error: countError,
    refetch: refetchCount,
  } = useReadContract({
    address: escrowAddress,
    abi: escrowAbi,
    functionName: "projectCount",
    chainId: CONTRACT_CHAIN_ID,
    query: {
      enabled: !!ESCROW_ADDRESS,
    },
  });

  const projectCount = Number(projectCountData ?? 0n);

  // Membatasi satu kali pemindaian maksimal 200 proyek
  // untuk menghindari permintaan RPC yang terlalu besar.
  const scannedCount = Math.min(projectCount, 200);

  const projectIds = useMemo(
    () => Array.from(
      { length: scannedCount },
      (_, index) => BigInt(index + 1)
    ),
    [scannedCount]
  );

  // 2. Membaca informasi setiap proyek.
  const {
    data: projectResults,
    isLoading: projectsLoading,
    error: projectsError,
    refetch: refetchProjects,
  } = useReadContracts({
    contracts: projectIds.map((projectId) => ({
      address: escrowAddress,
      abi: escrowAbi,
      functionName: "getProject" as const,
      args: [projectId] as const,
      chainId: CONTRACT_CHAIN_ID,
    })),
    query: {
      enabled: !!ESCROW_ADDRESS && projectIds.length > 0,
    },
  });

  // 3. Membaca kontribusi wallet pada setiap proyek.
  const {
    data: contributionResults,
    isLoading: contributionsLoading,
    error: contributionsError,
    refetch: refetchContributions,
  } = useReadContracts({
    contracts: projectIds.map((projectId) => ({
      address: escrowAddress,
      abi: escrowAbi,
      functionName: "getInvestorContribution" as const,
      args: [projectId, address ?? zeroAddress] as const,
      chainId: CONTRACT_CHAIN_ID,
    })),
    query: {
      enabled:
        !!ESCROW_ADDRESS &&
        isConnected &&
        !!address &&
        projectIds.length > 0,
    },
  });

  // 4. Menggabungkan data proyek dan kontribusi.
  // Hanya proyek dengan kontribusi lebih dari 0 yang ditampilkan.
  const investments = useMemo(() => {
    if (!projectResults || !contributionResults || !isConnected) {
      return [];
    }

    return projectIds.flatMap((projectId, index) => {
      const projectResult = projectResults[index];
      const contributionResult = contributionResults[index];

      if (
        projectResult?.status !== "success" ||
        contributionResult?.status !== "success"
      ) {
        return [];
      }

      const project = projectResult.result;
      const contribution = contributionResult.result;

      if (typeof contribution !== "bigint" || contribution <= 0n) {
        return [];
      }

      const targetAmount = project.targetAmount;
      const raisedAmount = project.raisedAmount;

      const progress =
        targetAmount > 0n
          ? Math.min(
              100,
              Number((raisedAmount * 10000n) / targetAmount) / 100
            )
          : 0;

      const metadata =
        typeof project.metadataURI === "string"
          ? project.metadataURI.trim()
          : "";

      return [{
        id: Number(projectId),
        projectName: formatProjectName(metadata, Number(projectId)),
        owner: project.owner,
        contribution,
        targetAmount,
        raisedAmount,
        releasedAmount: project.releasedAmount,
        refundedAmount: project.refundedAmount,
        deadline: Number(project.deadline),
        milestoneCount: Number(project.milestoneCount),
        releasedCount: Number(project.releasedCount),
        status: Number(project.status),
        progress,
      }];
    });
  }, [
    projectIds,
    projectResults,
    contributionResults,
    isConnected,
  ]);

  // 5. Menghitung ringkasan berdasarkan data blockchain.
  const summary = useMemo(() => {
    const totalContributed = investments.reduce(
      (total, investment) => total + investment.contribution,
      0n
    );

    const active = investments.filter(
      (investment) =>
        investment.status === 0 || investment.status === 1
    ).length;

    const completed = investments.filter(
      (investment) => investment.status === 2
    ).length;

    const cancelled = investments.filter(
      (investment) => investment.status === 3
    ).length;

    const releasedMilestones = investments.reduce(
      (total, investment) => total + investment.releasedCount,
      0
    );

    const totalMilestones = investments.reduce(
      (total, investment) => total + investment.milestoneCount,
      0
    );

    return {
      totalContributed,
      fundedProjects: investments.length,
      active,
      completed,
      cancelled,
      releasedMilestones,
      totalMilestones,
    };
  }, [investments]);

  // Distribusi kontribusi berdasarkan proyek.
  const distribution = useMemo(
    () =>
      investments.map((investment) => ({
        projectName: `#${investment.id}`,
        name: investment.projectName,
        value: Number(formatEther(investment.contribution)),
      })),
    [investments]
  );

  // Grafik jumlah proyek berdasarkan status kontrak.
  const statusData = useMemo(() => [
    { status: "Active", count: summary.active },
    {
      status: "Funded",
      count: investments.filter((item) => item.status === 1).length,
    },
    { status: "Completed", count: summary.completed },
    { status: "Cancelled", count: summary.cancelled },
  ], [investments, summary]);

  const isWrongNetwork =
    isConnected && chainId !== CONTRACT_CHAIN_ID;

  const isLoading =
    countLoading ||
    projectsLoading ||
    (isConnected && contributionsLoading);

  const failedProjectReads = (projectResults ?? []).filter(
  (result) => result.status === "failure"
).length;

const failedContributionReads = (contributionResults ?? []).filter(
  (result) => result.status === "failure"
).length;

const hasPartialReadError =
  failedProjectReads > 0 ||
  (isConnected && failedContributionReads > 0);

const hasError =
  !!countError ||
  !!projectsError ||
  !!contributionsError ||
  hasPartialReadError;

  const handleCopy = async () => {
    if (!walletAddress) return;

    try {
      await navigator.clipboard.writeText(walletAddress);
      setCopied(true);
      toast.success("Alamat wallet berhasil disalin");

      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Gagal menyalin alamat wallet");
    }
  };

  const handleRefresh = async () => {
  try {
    const [countResult, projectsResult, contributionsResult] =
      await Promise.all([
        refetchCount(),
        refetchProjects(),
        refetchContributions(),
      ]);

    const hasRefreshError =
      countResult.isError ||
      projectsResult.isError ||
      contributionsResult.isError ||
      projectsResult.data?.some(
        (item) => item.status === "failure"
      ) ||
      contributionsResult.data?.some(
        (item) => item.status === "failure"
      );

    if (hasRefreshError) {
      toast.error("Sebagian data blockchain gagal diperbarui");
      return;
    }

    toast.success("Data portofolio berhasil diperbarui");
  } catch {
    toast.error("Gagal memperbarui data portofolio");
  }
};


  const stats = [
    {
      label: "Total Contributions",
      value: `${formatEth(summary.totalContributed)} ETH`,
      sub: "Total kontribusi wallet",
      icon: Wallet,
    },
    {
  label: "Invested Projects",
  value: summary.fundedProjects.toString(),
  sub: "Proyek dengan kontribusi wallet",
  icon: Layers,
},
    {
      label: "Active Investments",
      value: summary.active.toString(),
      sub: "Proyek masih berjalan",
      icon: Activity,
    },
    {
      label: "Completed",
      value: summary.completed.toString(),
      sub: "Proyek telah selesai",
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="min-h-screen relative">
      {/* Header */}
      <header className="sticky top-0 z-40 glass border-b border-border">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
  to="/home"
  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
>
  <ArrowLeft className="h-4 w-4" />
  <span className="hidden sm:inline">Home</span>
</Link>

            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-primary-glow grid place-items-center">
                <PieIcon
                  className="h-4 w-4 text-primary-foreground"
                  strokeWidth={2.5}
                />
              </div>

              <div className="font-display font-bold leading-none">
                EduChain<span className="text-gradient-mint"> UMKM</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Link
              to="/explore"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors hidden sm:block"
            >
              Explore Projects
            </Link>

            <button
              onClick={handleRefresh}
              disabled={isLoading || !ESCROW_ADDRESS}
              className="h-9 w-9 rounded-lg border border-border grid place-items-center hover:bg-muted disabled:opacity-50"
              title="Refresh blockchain data"
            >
              <RefreshCw
                className={cn("h-4 w-4", isLoading && "animate-spin")}
              />
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-10 space-y-8">
        {/* Title */}
        <motion.div {...fadeUp}>
          <div className="font-mono text-xs text-primary uppercase tracking-wider mb-2">
            Investor Dashboard · Sepolia
          </div>

          <h1 className="font-display font-bold text-4xl md:text-5xl">
            Investor <span className="text-gradient-mint">Portfolio</span>
          </h1>

          <p className="text-muted-foreground mt-2 max-w-2xl">
            Pantau kontribusi dan perkembangan proyek UMKM berdasarkan
            data langsung dari smart contract EscrowMilestone.
          </p>
        </motion.div>

        {/* Connection and configuration warnings */}
        {!ESCROW_ADDRESS && (
          <Card className="border-destructive/40">
            <CardContent className="p-5 text-sm text-destructive">
              Alamat kontrak Escrow belum dikonfigurasi.
              Periksa VITE_ESCROW_CONTRACT_ADDRESS pada konfigurasi
              environment frontend.
            </CardContent>
          </Card>
        )}

        {!isConnected && (
          <Card className="border-primary/30">
            <CardContent className="p-5 text-sm text-muted-foreground">
              Hubungkan wallet investor untuk melihat kontribusi
              dan daftar proyek yang telah didanai.
            </CardContent>
          </Card>
        )}

        {isWrongNetwork && (
          <Card className="border-destructive/40">
            <CardContent className="p-5 text-sm text-destructive">
              Wallet sedang menggunakan jaringan yang salah.
              Silakan pindah ke Sepolia Testnet untuk membaca
              data portofolio.
            </CardContent>
          </Card>
        )}

        {hasError && (
  <Card className="border-destructive/40">
    <CardContent className="p-5 text-sm text-destructive">
      Gagal membaca sebagian data smart contract.
      {hasPartialReadError && (
        <span>
          {" "}Proyek gagal dibaca: {failedProjectReads}.
          Kontribusi gagal dibaca: {failedContributionReads}.
        </span>
      )}
      {" "}Periksa koneksi dan coba refresh kembali.
    </CardContent>
  </Card>
)}

        {projectCount > 200 && (
          <p className="text-xs text-muted-foreground">
            Menampilkan hasil pemindaian 200 dari {projectCount} proyek.
          </p>
        )}

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              {...fadeUp}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="glass border-border h-full">
                <CardContent className="p-5 sm:p-6">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 grid place-items-center mb-4">
                    <stat.icon
                      className="h-5 w-5 text-primary"
                      strokeWidth={1.8}
                    />
                  </div>

                  <div className="font-display font-bold text-2xl sm:text-3xl break-words">
                    {isLoading ? "..." : stat.value}
                  </div>

                  <div className="text-sm font-medium mt-1">
                    {stat.label}
                  </div>

                  <div className="text-xs text-muted-foreground mt-0.5">
                    {stat.sub}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Charts */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Investment Distribution */}
          <motion.div {...fadeUp} transition={{ delay: 0.1 }}>
            <Card className="glass border-border h-full">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <PieIcon className="h-4 w-4 text-primary" />
                  <CardTitle className="text-lg font-display">
                    Investment Distribution
                  </CardTitle>
                </div>

                <CardDescription>
                  Distribusi kontribusi aktual per proyek (ETH).
                </CardDescription>
              </CardHeader>

              <CardContent>
                {distribution.length > 0 ? (
                  <>
                    <ChartContainer
                      config={distributionChartConfig}
                      className="mx-auto aspect-square max-h-[280px]"
                    >
                      <PieChart>
                        <ChartTooltip
                          content={
                            <ChartTooltipContent nameKey="name" />
                          }
                        />

                        <Pie
                          data={distribution}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={3}
                          strokeWidth={2}
                        >
                          {distribution.map((item, index) => (
                            <Cell
                              key={item.projectName}
                              fill={PIE_COLORS[index % PIE_COLORS.length]}
                              stroke="hsl(220 40% 9%)"
                            />
                          ))}
                        </Pie>
                      </PieChart>
                    </ChartContainer>

                    <div className="grid grid-cols-2 gap-2 mt-4">
                      {distribution.map((item, index) => (
                        <div
                          key={item.projectName}
                          className="flex items-center gap-2 text-sm"
                        >
                          <span
                            className="h-3 w-3 rounded-sm shrink-0"
                            style={{
                              background: PIE_COLORS[
                                index % PIE_COLORS.length
                              ],
                            }}
                          />

                          <span className="text-muted-foreground truncate">
                            {item.projectName}
                          </span>

                          <span className="ml-auto font-mono text-xs">
                            {item.value.toFixed(4)} ETH
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="h-[280px] grid place-items-center text-center text-sm text-muted-foreground">
                    Belum ada data kontribusi untuk ditampilkan.
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Project Status */}
          <motion.div {...fadeUp} transition={{ delay: 0.15 }}>
            <Card className="glass border-border h-full">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-accent" />
                  <CardTitle className="text-lg font-display">
                    Project Status Overview
                  </CardTitle>
                </div>

                <CardDescription>
                  Jumlah proyek berdasarkan status smart contract.
                </CardDescription>
              </CardHeader>

              <CardContent>
                <ChartContainer
                  config={statusChartConfig}
                  className="aspect-auto h-[280px] w-full"
                >
                  <BarChart
                    data={statusData}
                    margin={{ left: -16, right: 8, top: 8 }}
                  >
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 3"
                      stroke="hsl(220 30% 18%)"
                    />

                    <XAxis
                      dataKey="status"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />

                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />

                    <ChartTooltip content={<ChartTooltipContent />} />

                    <Bar
                      dataKey="count"
                      fill="var(--color-count)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>

                <div className="text-xs text-muted-foreground text-center mt-2">
                  Berdasarkan proyek yang memiliki kontribusi wallet ini.
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Holdings + Wallet */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Investments List */}
          <motion.div
            {...fadeUp}
            transition={{ delay: 0.2 }}
            className="lg:col-span-2"
          >
            <Card className="glass border-border h-full">
              <CardHeader>
                <CardTitle className="text-lg font-display">
                  Your Investments
                </CardTitle>

                <CardDescription>
                  Daftar kontribusi wallet yang tercatat pada
                  smart contract EscrowMilestone.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3">
                {isLoading ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">
                    Membaca data investasi dari Sepolia...
                  </div>
                ) : !isConnected ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">
                    Hubungkan wallet untuk melihat investasi.
                  </div>
                ) : investments.length === 0 ? (
                  <div className="py-12 text-center">
                    <Wallet className="h-10 w-10 mx-auto text-muted-foreground mb-3" />

                    <div className="font-medium">
                      Belum ada investasi
                    </div>

                    <p className="text-sm text-muted-foreground mt-1">
                      Wallet ini belum memiliki kontribusi
                      pada proyek yang tercatat di EscrowMilestone.
                    </p>

                    <Link
                      to="/explore"
                      className="inline-flex items-center gap-2 mt-4 text-sm text-primary hover:underline"
                    >
                      Explore Projects
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : (
                  investments.map((investment) => {
                    const statusLabel =
                      PROJECT_STATUS[investment.status] ?? "Unknown";

                    return (
                      <div
                        key={investment.id}
                        className="rounded-2xl bg-background/40 border border-border p-4"
                      >
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-primary/10 grid place-items-center font-display font-bold text-sm text-primary">
                              #{investment.id}
                            </div>

                            <div>
                              <div className="font-display font-semibold">
                                {investment.projectName}
                              </div>

                              <div className="text-xs text-muted-foreground">
                                Project ID: {investment.id}
                              </div>
                            </div>
                          </div>

                          <Badge
                            variant="outline"
                            className={cn(
                              "border",
                              getStatusStyle(investment.status)
                            )}
                          >
                            {investment.status === 2 ? (
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                            ) : (
                              <Clock className="h-3 w-3 mr-1" />
                            )}

                            {statusLabel}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-sm">
                          <div>
                            <div className="text-xs text-muted-foreground">
                              Your Contribution
                            </div>

                            <div className="font-mono font-medium">
                              {formatEth(investment.contribution)} ETH
                            </div>
                          </div>

                          <div>
                            <div className="text-xs text-muted-foreground">
                              Project Raised
                            </div>

                            <div className="font-mono font-medium">
                              {formatEth(investment.raisedAmount)} ETH
                            </div>
                          </div>

                          <div>
                            <div className="text-xs text-muted-foreground">
                              Funding Target
                            </div>

                            <div className="font-mono font-medium">
                              {formatEth(investment.targetAmount)} ETH
                            </div>
                          </div>
                        </div>

                        <div className="mt-4">
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="text-muted-foreground">
                              Project Funding Progress
                            </span>

                            <span className="font-mono">
                              {investment.progress.toFixed(1)}%
                            </span>
                          </div>

                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{
                                width: `${investment.progress}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
                          <div>
                            <div className="text-xs text-muted-foreground">
                              Milestones Released
                            </div>

                            <div className="font-mono font-medium">
                              {investment.releasedCount} / {investment.milestoneCount}
                            </div>
                          </div>

                          <div>
                            <div className="text-xs text-muted-foreground">
                              Project Deadline
                            </div>

                            <div className="font-medium">
                              {investment.deadline > 0
                                ? new Date(
                                    investment.deadline * 1000
                                  ).toLocaleDateString("id-ID")
                                : "-"}
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-between items-center mt-4 pt-3 border-t border-border">
                          <span className="text-xs text-muted-foreground">
                            Owner: {shortenAddress(investment.owner)}
                          </span>

                          <Link
  to={`/escrow?projectId=${investment.id}`}
  className="text-xs text-primary hover:underline"
>
  View Escrow
</Link>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Wallet Information */}
          <motion.div {...fadeUp} transition={{ delay: 0.25 }}>
            <Card className="glass border-primary/30 h-full">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 grid place-items-center">
                    <Wallet className="h-5 w-5 text-primary" />
                  </div>

                  <div>
                    <CardTitle className="text-lg font-display">
                      Wallet Info
                    </CardTitle>

                    <CardDescription>
                      Detail koneksi wallet.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="rounded-xl bg-background/40 border border-border p-4">
                  <div className="text-xs text-muted-foreground mb-1">
                    Wallet Address
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs break-all">
                      {walletAddress
                        ? shortenAddress(walletAddress)
                        : "Belum terhubung"}
                    </span>

                    <button
                      onClick={handleCopy}
                      disabled={!walletAddress}
                      className="h-7 w-7 rounded-md grid place-items-center hover:bg-muted transition-colors shrink-0 disabled:opacity-40"
                      title="Copy address"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                    </button>
                  </div>

                  {walletAddress && (
                    <a
                      href={explorerAddress(walletAddress)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 mt-3 text-xs text-primary hover:underline"
                    >
                      View on Etherscan
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-xl bg-background/40 border border-border p-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">
                      Wallet Status
                    </span>
                  </div>

                  <Badge variant="outline">
                    {isConnected ? "Connected" : "Disconnected"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-background/40 border border-border p-4">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-accent" />
                    <span className="text-sm font-medium">
                      Network
                    </span>
                  </div>

                  <span className="text-xs font-mono text-accent">
                    {!isConnected
                      ? "-"
                      : chainId === CONTRACT_CHAIN_ID
                        ? "Sepolia Testnet"
                        : `Wrong Network (${chainId})`}
                  </span>
                </div>

                <div className="rounded-xl bg-background/40 border border-border p-4">
                  <div className="text-xs text-muted-foreground mb-2">
                    Total Wallet Contributions
                  </div>

                  <div className="font-display font-bold text-2xl">
                    {isLoading
                      ? "..."
                      : `${formatEth(summary.totalContributed)} ETH`}
                  </div>

                  <div className="text-xs text-muted-foreground mt-2">
                    Berdasarkan data kontribusi yang dibaca
                    dari smart contract.
                  </div>
                </div>

                <div className="rounded-xl bg-background/40 border border-border p-4">
                  <div className="text-xs text-muted-foreground mb-2">
                    Milestone Progress
                  </div>

                  <div className="font-display font-bold text-2xl">
                    {summary.releasedMilestones} / {summary.totalMilestones}
                  </div>

                  <div className="text-xs text-muted-foreground mt-2">
                    Total milestone yang telah dirilis pada
                    proyek investasi wallet ini.
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Blockchain information */}
        <div className="text-center text-xs text-muted-foreground space-y-1">
          <p>
            Data bersumber dari EscrowMilestone Smart Contract
            di Sepolia Testnet.
          </p>
          <p>
            Total proyek terdaftar: {projectCount}
          </p>
        </div>
      </main>
    </div>
  );
};

export default Portfolio;
