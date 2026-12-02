"use client";

import { ContactForm } from "@/app/components/ContactForm";
import { useDictionary } from "@/app/components/LocaleProvider";
import { Modal } from "@/app/components/Modal";
import { normalizeInquiryPageUrl } from "@/lib/submissions";

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ContactModal({ isOpen, onClose }: ContactModalProps) {
  const dictionary = useDictionary();
  const currentUrl = typeof window === "undefined" ? "" : normalizeInquiryPageUrl(
    window.location.pathname,
    window.location.origin,
  );

  return (
    <Modal
      isOpen={isOpen}
      title={dictionary.footer.contact}
      description={dictionary.footer.contactDescription}
      onClose={onClose}
      keepMounted
    >
      <ContactForm defaultPageUrl={currentUrl} onSuccessConfirm={onClose} />
    </Modal>
  );
}
