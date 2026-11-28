package soa.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import soa.model.Notification;
import soa.service.NotificationService;

@RestController
@RequestMapping("api/notifications")
public class NotificationController {

	private final NotificationService NS;

	public NotificationController(NotificationService NS) {
		this.NS = NS;
	}

	@PostMapping("send")
	public Object sendNotification(@RequestBody Notification notification) {
		return NS.sendNotification(notification);
	}

	@PostMapping
	public Object createNotification(@RequestBody Notification notification) {
		return NS.sendNotification(notification);
	}

	@GetMapping("user/{username}")
	public Object getNotificationsByUser(@PathVariable String username) {
		return NS.getNotificationsByUser(username);
	}

	@GetMapping("user/{username}/unread")
	public Object getUnreadNotificationsByUser(@PathVariable String username) {
		return NS.getUnreadNotificationsByUser(username);
	}

	@PutMapping("{id}/read")
	public Object markAsRead(@PathVariable Long id) {
		return NS.markAsRead(id);
	}

	@GetMapping("equipment/{equipmentId}")
	public Object getNotificationsByEquipment(@PathVariable Long equipmentId) {
		return NS.getNotificationsByEquipment(equipmentId);
	}

	@GetMapping
	public Object getAllNotifications() {
		return NS.getAllNotifications();
	}
}
