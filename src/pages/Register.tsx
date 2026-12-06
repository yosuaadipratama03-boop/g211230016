
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Store } from "lucide-react";
import { toast } from "sonner";
import { API_BASE_URL } from "@/lib/trustScoreApi";

const Register = () => {
  const [form, setForm] = useState({
    businessName: "",
    ownerName: "",
    phone: "",
    address: "",
    category: "",
    description: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [applicantId, setApplicantId] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (
      !form.businessName.trim() ||
      !form.ownerName.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.category ||
      form.description.trim().length < 30
    ) {
      toast.error("Lengkapi seluruh data. Deskripsi minimal 30 karakter.");
      return;
    }

    try {
      setSubmitting(true);

      const response = await fetch(`${API_BASE_URL}/api/registrations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Pendaftaran gagal dikirim.");
      }

      // Simpan Applicant ID untuk digunakan pada tahap berikutnya.
      localStorage.setItem("educhain.applicantId.v1", data.applicantId);

      setApplicantId(data.applicantId);

      toast.success("Pendaftaran berhasil dikirim!", {
        description: "Data usaha tersimpan dan menunggu pemeriksaan admin.",
      });

    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Tidak dapat menghubungi server.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground px-5 py-10">
      <div className="max-w-2xl mx-auto">
        <Link
  to="/home"
  className="inline-flex items-center gap-2 text-muted-foreground mb-8"
>
  <ArrowLeft className="h-4 w-4" />
  Kembali ke Home
</Link>

        <div className="glass rounded-3xl p-7 md:p-10">
          <Store className="h-10 w-10 text-primary mb-5" />

          <h1 className="text-3xl font-bold mb-2">
            Pendaftaran UMKM
          </h1>

          <p className="text-muted-foreground mb-8">
            Lengkapi data usaha untuk mengajukan pendaftaran di EduChain UMKM.
          </p>

          {applicantId ? (
            <div className="rounded-xl border border-border bg-background p-5 space-y-3">
              <h2 className="text-lg font-semibold">
                Pendaftaran berhasil!
              </h2>

              <p className="text-sm text-muted-foreground">
                Data kamu sudah tersimpan di backend dan sedang menunggu pemeriksaan admin.
              </p>

              <div>
                <p className="text-sm text-muted-foreground mb-1">
                  Applicant ID
                </p>
                <p className="font-mono text-sm break-all">
                  {applicantId}
                </p>
              </div>

              <div className="inline-flex rounded-full bg-yellow-500/10 px-3 py-1 text-sm text-yellow-600">
                Menunggu pemeriksaan
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {[
                {
                  key: "businessName",
                  label: "Nama Usaha",
                  placeholder: "Contoh: Enggal Group",
                },
                {
                  key: "ownerName",
                  label: "Nama Pemilik",
                  placeholder: "Nama lengkap pemilik",
                },
                {
                  key: "phone",
                  label: "Nomor HP",
                  placeholder: "08xxxxxxxxxx",
                },
                {
                  key: "address",
                  label: "Alamat Usaha",
                  placeholder: "Alamat lengkap usaha",
                },
              ].map((field) => (
                <div key={field.key}>
                  <label className="block text-sm font-medium mb-2">
                    {field.label}
                  </label>

                  <input
                    required
                    value={form[field.key as keyof typeof form]}
                    onChange={(e) =>
                      setForm({ ...form, [field.key]: e.target.value })
                    }
                    placeholder={field.placeholder}
                    className="w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary"
                  />
                </div>
              ))}

              <div>
                <label className="block text-sm font-medium mb-2">
                  Bidang Usaha
                </label>

                <select
                  required
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className="w-full rounded-xl border border-border bg-background px-4 py-3"
                >
                  <option value="">Pilih bidang usaha</option>
                  <option value="Kuliner">Kuliner</option>
                  <option value="Fashion">Fashion</option>
                  <option value="Pertanian">Pertanian</option>
                  <option value="Kerajinan">Kerajinan</option>
                  <option value="Jasa">Jasa</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Deskripsi Usaha
                </label>

                <textarea
                  required
                  minLength={30}
                  maxLength={500}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Ceritakan profil dan kegiatan usaha Anda..."
                  rows={5}
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? "Mengirim Pendaftaran..." : "Ajukan Pendaftaran"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default Register;
