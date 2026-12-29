export interface AddressView {
  id?: string;
  label?: string;
  addressLine: string;
  district: string;
  upazila?: string;
  postCode?: string;
  isDefault: boolean;
}

export interface CustomerView {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  altPhone?: string;
  addresses: AddressView[];
}
