#import <React/RCTBridgeModule.h>
#import <arpa/inet.h>
#import <sys/socket.h>

/// A web server inside the app with one picture, `/photo.png`, for the "Images" showcase page. It
/// listens on this device only, so nothing leaves it.
@interface ShowcaseImageServer : NSObject <RCTBridgeModule>
@end

@implementation ShowcaseImageServer {
  // Everything runs on this queue: the exported methods and the connections.
  dispatch_queue_t _queue;
  dispatch_source_t _listener;
}

RCT_EXPORT_MODULE()

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (instancetype)init
{
  if (self = [super init]) {
    _queue = dispatch_queue_create("showcase.images", DISPATCH_QUEUE_SERIAL);
  }
  return self;
}

- (dispatch_queue_t)methodQueue
{
  return _queue;
}

- (void)dealloc
{
  if (_listener) {
    dispatch_source_cancel(_listener);
  }
}

/// Resolves to the port.
RCT_EXPORT_METHOD(start:(NSString *)pngBase64
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
{
  [self stop];
  NSData *picture = [[NSData alloc] initWithBase64EncodedString:pngBase64 options:0];
  int server = socket(AF_INET, SOCK_STREAM, 0);
  struct sockaddr_in address = {
      .sin_len = sizeof(address),
      .sin_family = AF_INET,
      .sin_addr.s_addr = htonl(INADDR_LOOPBACK),
  };
  socklen_t length = sizeof(address);
  if (server < 0 || bind(server, (struct sockaddr *)&address, length) != 0 || listen(server, 8) != 0 ||
      getsockname(server, (struct sockaddr *)&address, &length) != 0) {
    if (server >= 0) {
      close(server);
    }
    reject(@"image_server", @"The image server could not start", nil);
    return;
  }
  _listener = dispatch_source_create(DISPATCH_SOURCE_TYPE_READ, (uintptr_t)server, 0, _queue);
  dispatch_source_set_event_handler(_listener, ^{
    [ShowcaseImageServer answer:accept(server, NULL, NULL) picture:picture];
  });
  dispatch_source_set_cancel_handler(_listener, ^{
    close(server);
  });
  dispatch_resume(_listener);
  resolve(@(ntohs(address.sin_port)));
}

RCT_EXPORT_METHOD(stop)
{
  if (_listener) {
    dispatch_source_cancel(_listener);
    _listener = nil;
  }
}

+ (void)answer:(int)client picture:(NSData *)picture
{
  if (client < 0) {
    return;
  }
  int on = 1;
  struct timeval timeout = {.tv_sec = 2};
  setsockopt(client, SOL_SOCKET, SO_NOSIGPIPE, &on, sizeof(on));
  setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof(timeout));

  char request[8192];
  ssize_t count = recv(client, request, sizeof(request), 0);
  const char *wanted = "GET /photo.png ";
  BOOL found = count >= (ssize_t)strlen(wanted) && strncmp(request, wanted, strlen(wanted)) == 0;
  NSData *body = found ? picture : [NSData data];
  NSString *head = [NSString
      stringWithFormat:@"HTTP/1.1 %@\r\nContent-Type: %@\r\nContent-Length: %lu\r\n"
                        "Cache-Control: no-store\r\nConnection: close\r\n\r\n",
                       found ? @"200 OK" : @"404 Not Found",
                       found ? @"image/png" : @"text/plain",
                       (unsigned long)body.length];
  NSMutableData *reply = [[head dataUsingEncoding:NSUTF8StringEncoding] mutableCopy];
  [reply appendData:body];
  send(client, reply.bytes, reply.length, 0);
  close(client);
}

@end
