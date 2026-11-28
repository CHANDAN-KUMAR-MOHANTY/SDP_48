package soa.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "payments")
public class PaymentRecord {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "transaction_id", unique = true, nullable = false)
	private String transactionId;

	@Column(name = "booking_reference", nullable = false)
	private String bookingReference;

	@Column(name = "contractor_username", nullable = false)
	private String contractorUsername;

	@Column(name = "equipment_id", nullable = false)
	private Long equipmentId;

	@Column(name = "equipment_name")
	private String equipmentName;

	@Column(name = "start_date")
	private String startDate;

	@Column(name = "end_date")
	private String endDate;

	@Column(name = "total_days")
	private Long totalDays;

	@Column(name = "daily_rate")
	private Double dailyRate;

	@Column(name = "subtotal", nullable = false)
	private Double subtotal;

	@Column(name = "tax_rate")
	private Double taxRate; // e.g. 18.0 for 18% GST

	@Column(name = "tax_amount", nullable = false)
	private Double taxAmount;

	@Column(name = "total_amount", nullable = false)
	private Double totalAmount;

	@Column(name = "delivery_site_address")
	private String deliverySiteAddress;

	@Column(name = "payment_method", nullable = false)
	private String paymentMethod; // UPI, CREDIT_CARD, NET_BANKING, PURCHASE_ORDER

	@Column(name = "payment_status", nullable = false)
	private String paymentStatus; // SUCCESS, PENDING, FAILED

	@Column(name = "payment_date", nullable = false)
	private String paymentDate;

	public PaymentRecord() {
	}

	public Long getId() {
		return id;
	}

	public void setId(Long id) {
		this.id = id;
	}

	public String getTransactionId() {
		return transactionId;
	}

	public void setTransactionId(String transactionId) {
		this.transactionId = transactionId;
	}

	public String getBookingReference() {
		return bookingReference;
	}

	public void setBookingReference(String bookingReference) {
		this.bookingReference = bookingReference;
	}

	public String getContractorUsername() {
		return contractorUsername;
	}

	public void setContractorUsername(String contractorUsername) {
		this.contractorUsername = contractorUsername;
	}

	public Long getEquipmentId() {
		return equipmentId;
	}

	public void setEquipmentId(Long equipmentId) {
		this.equipmentId = equipmentId;
	}

	public String getEquipmentName() {
		return equipmentName;
	}

	public void setEquipmentName(String equipmentName) {
		this.equipmentName = equipmentName;
	}

	public String getStartDate() {
		return startDate;
	}

	public void setStartDate(String startDate) {
		this.startDate = startDate;
	}

	public String getEndDate() {
		return endDate;
	}

	public void setEndDate(String endDate) {
		this.endDate = endDate;
	}

	public Long getTotalDays() {
		return totalDays;
	}

	public void setTotalDays(Long totalDays) {
		this.totalDays = totalDays;
	}

	public Double getDailyRate() {
		return dailyRate;
	}

	public void setDailyRate(Double dailyRate) {
		this.dailyRate = dailyRate;
	}

	public Double getSubtotal() {
		return subtotal;
	}

	public void setSubtotal(Double subtotal) {
		this.subtotal = subtotal;
	}

	public Double getTaxRate() {
		return taxRate;
	}

	public void setTaxRate(Double taxRate) {
		this.taxRate = taxRate;
	}

	public Double getTaxAmount() {
		return taxAmount;
	}

	public void setTaxAmount(Double taxAmount) {
		this.taxAmount = taxAmount;
	}

	public Double getTotalAmount() {
		return totalAmount;
	}

	public void setTotalAmount(Double totalAmount) {
		this.totalAmount = totalAmount;
	}

	public String getDeliverySiteAddress() {
		return deliverySiteAddress;
	}

	public void setDeliverySiteAddress(String deliverySiteAddress) {
		this.deliverySiteAddress = deliverySiteAddress;
	}

	public String getPaymentMethod() {
		return paymentMethod;
	}

	public void setPaymentMethod(String paymentMethod) {
		this.paymentMethod = paymentMethod;
	}

	public String getPaymentStatus() {
		return paymentStatus;
	}

	public void setPaymentStatus(String paymentStatus) {
		this.paymentStatus = paymentStatus;
	}

	public String getPaymentDate() {
		return paymentDate;
	}

	public void setPaymentDate(String paymentDate) {
		this.paymentDate = paymentDate;
	}
}
