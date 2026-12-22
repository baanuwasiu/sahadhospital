import { useEffect, useState } from "react";
import { Building2, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import type { Contact } from "../types";
import { Button, Field, Input, Modal, Select } from "./ui";

export function ContactModal({
  open,
  onClose,
  kind,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  kind: "customer" | "supplier";
  onCreated?: (contact: Contact) => void;
}) {
  const { addContact } = useApp();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<"active" | "lead">("active");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
  }, [open]);

  const isCustomer = kind === "customer";
  const submit = () => {
    const result = addContact({
      kind,
      name,
      category,
      contactName,
      email,
      phone,
      status: isCustomer ? status : "active",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success(`${result.data.name} added to ${isCustomer ? "customers" : "suppliers"}`);
    setName("");
    setCategory("");
    setContactName("");
    setEmail("");
    setPhone("");
    setStatus("active");
    onCreated?.(result.data);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isCustomer ? "Add a customer" : "Add a supplier"}
      subtitle={
        isCustomer
          ? "HMOs, corporate schemes, referring clinics and individual patient groups."
          : "Keep the supplier directory tidy so every expense can be traced to who it was paid to."
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>
            {isCustomer ? <Users size={15} /> : <Building2 size={15} />} Add {isCustomer ? "customer" : "supplier"}
          </Button>
        </>
      }
    >
      <div className="form-stack">
        {error && <div className="form-alert">{error}</div>}
        <div className="form-grid form-grid--two">
          <Field label={isCustomer ? "Customer / scheme name" : "Supplier name"} required>
            <Input
              value={name}
              placeholder={isCustomer ? "e.g. Beacon Health Staff Scheme" : "e.g. Northgate Diagnostics Ltd"}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field label="Category">
            <Input
              value={category}
              placeholder={isCustomer ? "e.g. Corporate health scheme" : "e.g. Laboratory reagents"}
              onChange={(event) => setCategory(event.target.value)}
            />
          </Field>
        </div>
        <div className="form-grid form-grid--two">
          <Field label="Primary contact">
            <Input
              value={contactName}
              placeholder="Full name"
              onChange={(event) => setContactName(event.target.value)}
            />
          </Field>
          {isCustomer ? (
            <Field label="Relationship">
              <Select value={status} onChange={(event) => setStatus(event.target.value as "active" | "lead")}>
                <option value="active">Active customer</option>
                <option value="lead">Lead / prospect</option>
              </Select>
            </Field>
          ) : (
            <Field label="Email">
              <Input type="email" value={email} placeholder="accounts@supplier.com" onChange={(event) => setEmail(event.target.value)} />
            </Field>
          )}
        </div>
        <div className="form-grid form-grid--two">
          {isCustomer && (
            <Field label="Email">
              <Input type="email" value={email} placeholder="accounts@customer.com" onChange={(event) => setEmail(event.target.value)} />
            </Field>
          )}
          <Field label="Phone">
            <Input value={phone} placeholder="+234 ..." onChange={(event) => setPhone(event.target.value)} />
          </Field>
        </div>
        {isCustomer && (
          <div className="modal-note">
            <Plus size={16} />
            <p>New customers appear straight away in receipt journals and the customer directory.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
